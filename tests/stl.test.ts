import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { skyline } from '../scripts/stl'
import { transform } from '../src/data'

it('exports one closed oriented shell with the measured envelope and raised face', async () => {
  const bytes = await skyline(transform(JSON.parse(readFileSync('fixtures/sujithq-2026.sample.json','utf8'))))
  const count = bytes.readUInt32LE(80)
  expect(count).toBeGreaterThan(4000)
  expect(count).toBeLessThan(100000)
  expect(bytes.length).toBe(84+count*50)
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity]
  const edges = new Map<string,number[]>()
  const neighbors = Array.from({length:count},()=>new Set<number>())
  let raised = 0
  for (let i=0;i<count;i++) {
    const vertices = [0,1,2].map(j => [0,1,2].map(k => {
      const n = bytes.readFloatLE(96+i*50+j*12+k*4)
      min[k] = Math.min(min[k],n)
      max[k] = Math.max(max[k],n)
      return n
    }))
    if (vertices.every(v=>v[1] === 0)) raised++
    for (let j=0;j<3;j++) {
      const a = vertices[j].join(','), b = vertices[(j+1)%3].join(',')
      const key = a<b ? `${a}/${b}` : `${b}/${a}`
      const incidents = edges.get(key) ?? []
      incidents.push((i+1)*(a<b ? 1 : -1))
      edges.set(key,incidents)
    }
  }
  expect(min).toEqual([0,0,0])
  expect(max).toEqual([142.5,28.5,35])
  expect(raised).toBeGreaterThan(30)
  for (const pair of edges.values()) {
    if (pair.length !== 2 || pair[0]*pair[1] >= 0) throw Error('Unpaired or reversed edge')
    const [a,b] = pair.map(x=>Math.abs(x)-1)
    neighbors[a].add(b)
    neighbors[b].add(a)
  }
  const connected = new Set([0])
  for (const face of connected) neighbors[face].forEach(i=>connected.add(i))
  expect(connected.size).toBe(count)
})
