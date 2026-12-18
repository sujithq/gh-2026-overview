import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import Module from 'manifold-3d'
import { Vector3 } from 'three'
import { type City, transform } from '../src/data.ts'

// Seven-row lettering on the vertical front face, each bit a 1 mm stroke.
const glyphs: Record<string,number[]> = {
  s:[0,0,31,16,31,1,31], u:[0,0,17,17,17,17,31], j:[2,0,2,2,2,18,30],
  i:[4,0,12,4,4,4,14], t:[8,8,31,8,8,8,15], h:[16,16,31,17,17,17,17],
  q:[0,31,17,17,31,1,1], ' ':[0], '2':[31,1,1,31,16,16,31],
  '0':[31,17,17,17,17,17,31], '6':[31,16,16,31,17,17,31],
}

export async function skyline(city: City) {
  const api = await Module()
  api.setup()
  const { Manifold } = api
  const parts = [Manifold.cube([142.5,27.5,10]).translate([0,1,0])]
  const max = city.days[city.peaks[0]].count
  for (const day of city.days) {
    if (!day.count) continue
    const height = 2.5 + 22.5 * Math.sqrt(day.count/max)
    parts.push(Manifold.cube([2.1,2.1,height+.5])
      .translate([5.2+day.week*2.5,6.2+(6-day.row)*2.5,9.5]))
  }
  const label = 'sujithq 2026'
  const left = (142.5 - (label.length*6-1))/2
  for (const [i,ch] of [...label].entries()) {
    glyphs[ch].forEach((row,r) => {
      for (let x=0;x<5;x++) {
        if (row & (16>>x)) parts.push(Manifold.cube([1,1.5,1]).translate([left+i*6+x,0,7.5-r]))
      }
    })
  }
  const solid = Manifold.union(parts)
  if (solid.status() !== 'NoError' || solid.decompose().length !== 1) throw Error('Expected one valid solid')
  const mesh = solid.getMesh()
  const bytes = Buffer.alloc(84 + 50*mesh.numTri)
  bytes.write(label)
  bytes.writeUInt32LE(mesh.numTri,80)
  for (let i=0;i<mesh.numTri;i++) {
    const [a,b,c] = [0,1,2].map(j => new Vector3().fromArray(mesh.position(mesh.triVerts[3*i+j])))
    const normal = new Vector3().subVectors(b,a).cross(new Vector3().subVectors(c,a)).normalize()
    if (!normal.lengthSq()) throw Error('Degenerate facet')
    let offset = 84+i*50
    for (const vector of [normal,a,b,c]) {
      for (const n of vector) offset = bytes.writeFloatLE(n,offset)
    }
  }
  return bytes
}

if (import.meta.main) {
  const file = 'public/data/2026.json'
  if (!existsSync(file)) {
    mkdirSync('public/data', { recursive:true })
    const frozen = 'fixtures/2026.final.json'
    copyFileSync(existsSync(frozen) ? frozen : 'fixtures/2026.sample.json',file)
  }
  const bytes = await skyline(transform(JSON.parse(readFileSync(file,'utf8'))))
  mkdirSync('dist',{recursive:true})
  for (const dir of ['public','dist']) writeFileSync(`${dir}/sujithq-2026-github-skyline.stl`,bytes)
  console.log(`One solid · ${bytes.readUInt32LE(80)} triangles`)
}
