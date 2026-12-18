import { expect, it } from 'vitest'
import { checkedSnapshot } from '../scripts/calendar'
import { dayCount, validate } from '../scripts/config'
import { plan } from '../scripts/narration'
import { schedule } from '../scripts/schedule'
import { skyline } from '../scripts/stl'
import { transform, type Sample } from '../src/data'
import { timeline } from '../story/timeline'

const alternate = validate({
  username:'abcdefghijklmnopqrstuvwxyz-0123456789-x',year:2028,displayName:'Alex & Friends',
  narrator:{
    engine:'mai',voice:'Harper',locale:'en-US',style:'narrator',
    kokoroVoice:'af_heart',pronunciations:{},auditions:[],
  },
  districts:[
    {id:'other',name:'Unmapped',color:'#777777',repos:[]},
    {id:'ocean',name:'Sea',color:'#4488ff',repos:['wave']},
    {id:'land',name:'Land',color:'#66ee55',repos:['earth']},
  ],
  featured:['land','ocean'],exclude:['skip-me'],
})

function calendar(year:number) {
  const days: Sample[] = Array.from({length:dayCount(year)},(_,i)=>({
    date:new Date(Date.UTC(year,0,i+1)).toISOString().slice(0,10),count:0,repos:{},
  }))
  return {username:alternate.username,year,asOf:`${year+1}-01-01`,days}
}

it('rejects ambiguous assignments, invalid identity, unknown fields and missing featured IDs',()=>{
  for (const patch of [{username:'bad--name'},{year:2028.5},{secret:'not-allowed'},
    {featured:['missing']},{featured:['land','land']},{exclude:['WAVE']},
    {districts:[...alternate.districts,alternate.districts[0]]},
    {narrator:{...alternate.narrator,style:'"invalid'}}]) {
    expect(()=>validate({...alternate,...patch})).toThrow()
  }
})

it('never rebrands another calendar and filters opt-outs even from local files',()=>{
  const data=calendar(2028)
  data.days[59].count=5
  data.days[59].repos={'Skip-Me':4,wave:1}
  expect(checkedSnapshot(data,alternate).days[59]).toEqual({date:'2028-02-29',count:5,repos:{wave:1}})
  expect(()=>checkedSnapshot({...data,username:'wrong'},alternate)).toThrow()
  expect(()=>checkedSnapshot(calendar(2024),alternate)).toThrow()
  expect(()=>checkedSnapshot({...data,days:data.days.slice(1)},alternate)).toThrow()
  expect(schedule(2028,'2028-04-01',true,false)).toBe('publish')
  expect(schedule(2028,'2029-01-01',true,false)).toBe('freeze')
  expect(schedule(2028,'2029-01-02',true,false)).toBe('skip')
  expect(()=>schedule(2028,'2029-01-02',false,false)).toThrow()
})

it('keys alternate recordings by identity, voice, style and dictionary, not array order',()=>{
  const take=plan(alternate)
  expect(take.approved).toBe(false)
  expect(take.sections.land.title).toBe('Land')
  expect(JSON.stringify(take.sections)).not.toContain('Quintelier')
  expect(plan({...alternate,districts:alternate.districts.toReversed()}).key).toBe(take.key)
  for (const patch of [{voice:'Amelia'},{locale:'en-AU'},{style:'audiobook'},{pronunciations:{sky:'skye'}}]) {
    expect(plan({...alternate,narrator:{...alternate.narrator,...patch}}).key).not.toBe(take.key)
  }
  expect(plan({...alternate,username:'another'}).key).not.toBe(take.key)
  expect(plan({...alternate,narrator:{...alternate.narrator,kokoroVoice:'bf_emma'}}).key).toBe(take.key)
})

it('keeps Kokoro takes across MAI edits but invalidates active speech changes',()=>{
  const narrator = {...alternate.narrator,engine:'kokoro' as const}
  const key = plan({...alternate,narrator}).key
  expect(plan({...alternate,narrator:{...narrator,voice:'Amelia',style:'audiobook'}}).key).toBe(key)
  for (const patch of [{kokoroVoice:'bf_emma'},{locale:'en-GB'},{pronunciations:{sky:'skye'}}]) {
    expect(plan({...alternate,narrator:{...narrator,...patch}}).key).not.toBe(key)
  }
})

it('handles empty and one-day activity with a Sunday start or a 54th column',async ()=>{
  const empty=calendar(2023)
  empty.asOf='2023-01-02'
  const city=transform(empty)
  expect(city.days[0].row).toBe(0)
  expect(city.weeks).toHaveLength(53)
  expect(timeline(city).flatMap(ch=>ch.cues).filter(c=>c.stop).map(c=>c.stop)).toEqual(['route'])
  const leap=calendar(2028)
  leap.days[365].count=2
  const sparse=transform(leap)
  expect(sparse.weeks).toHaveLength(54)
  expect(sparse.days.at(-1)).toMatchObject({week:53,row:0})
  expect(sparse.streak).toEqual({start:365,length:1})
  expect(timeline(sparse).flatMap(ch=>ch.cues).some(c=>c.stop==='streak')).toBe(false)
  const label=`${alternate.username} 2028`
  const bytes=await skyline(sparse,label)
  expect(bytes.toString('ascii',0,label.length)).toBe(label)
  let right=0
  for(let i=96;i<bytes.length;i+=50) for(let j=0;j<3;j++) right=Math.max(right,bytes.readFloatLE(i+j*12))
  expect(right).toBe(145)
})
