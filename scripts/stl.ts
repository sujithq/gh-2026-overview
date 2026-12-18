import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import Module from 'manifold-3d'
import { Vector3 } from 'three'
import { type City, printWidth, transform } from '../src/data.ts'
import { modelLabel, modelName, year } from '../src/config/districts.ts'

// Seven-row lettering on the vertical front face, each bit a 1 mm stroke.
const glyphs: Record<string,number[]> = {
  s:[0,0,31,16,31,1,31], u:[0,0,17,17,17,17,31], j:[2,0,2,2,2,18,30],
  i:[4,0,12,4,4,4,14], t:[8,8,31,8,8,8,15], h:[16,16,31,17,17,17,17],
  q:[0,31,17,17,31,1,1], ' ':[0], '2':[31,1,1,31,16,16,31],
  '0':[31,17,17,17,17,17,31], '6':[31,16,16,31,17,17,31],
  a:[0,0,31,1,31,17,31], b:[16,16,31,17,17,17,31], c:[0,0,31,16,16,16,31],
  d:[1,1,31,17,17,17,31], e:[0,0,31,17,31,16,31], f:[15,8,30,8,8,8,8],
  g:[0,31,17,17,31,1,31], k:[16,16,19,22,28,22,19], l:[12,4,4,4,4,4,14],
  m:[0,0,31,21,21,21,21], n:[0,0,31,17,17,17,17], o:[0,0,31,17,17,17,31],
  p:[0,31,17,17,31,16,16], r:[0,0,31,16,16,16,16], v:[0,0,17,17,27,14,4],
  w:[0,0,17,17,21,21,31], x:[0,0,27,14,4,14,27], y:[0,17,17,17,31,1,31],
  z:[0,0,31,3,14,24,31], '-':[0,0,0,31,0,0,0],
  '1':[4,12,4,4,4,4,31], '3':[31,1,1,15,1,1,31], '4':[17,17,17,31,1,1,1],
  '5':[31,16,16,31,1,1,31], '7':[31,1,1,3,6,4,4], '8':[31,17,17,31,17,17,31],
  '9':[31,17,17,31,1,1,31],
}

export async function skyline(city: City, label = modelLabel) {
  const api = await Module()
  api.setup()
  const { Manifold } = api
  const width = printWidth(city)
  const parts = [Manifold.cube([width,27.5,10]).translate([0,1,0])]
  const max = city.days[city.peaks[0]]?.count ?? 0
  for (const day of city.days) {
    if (!day.count) continue
    const height = 2.5 + 22.5 * Math.sqrt(day.count/max)
    parts.push(Manifold.cube([2.1,2.1,height+.5])
      .translate([5.2+day.week*2.5,6.2+(6-day.row)*2.5,9.5]))
  }
  const columns = label.length*6-1
  const stroke = Math.min(1, Math.floor((width-10)*16/columns)/16)
  const left = (width - columns*stroke)/2
  for (const [i,ch] of [...label].entries()) {
    glyphs[ch].forEach((row,r) => {
      for (let x=0;x<5;x++) {
        if (row & (16>>x)) parts.push(Manifold.cube([stroke,1.5,1]).translate([left+(i*6+x)*stroke,0,7.5-r]))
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
  const file = `.skyline/public/data/${year}.json`
  const bytes = await skyline(transform(JSON.parse(readFileSync(file,'utf8'))))
  mkdirSync('dist',{recursive:true})
  for (const dir of ['.skyline/public','dist']) writeFileSync(`${dir}/${modelName}`,bytes)
  console.log(`One solid · ${bytes.readUInt32LE(80)} triangles`)
}
