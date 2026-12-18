import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Shot } from '../story/timeline'
import { districts } from './config/districts'
import type { City } from './data'

export function scene(canvas: HTMLCanvasElement, city: City, inspect: (id: number) => void) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  const world = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .05, 250)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enabled = false
  orbit.maxPolarAngle = Math.PI * .49
  orbit.minDistance = 3
  orbit.maxDistance = 110
  const box = new T.BoxGeometry()
  const mesh = (material: T.Material, count = city.days.length) => {
    const instances = new T.InstancedMesh(box, material, count)
    instances.frustumCulled = false
    world.add(instances)
    return instances
  }
  const basic = () => new T.MeshBasicMaterial()
  const blocks = mesh(new T.ShaderMaterial({
    vertexShader: `
      varying vec3 tint, side, pos;
      void main(){
        tint=instanceColor;
        side=normal;
        pos=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      varying vec3 tint, side, pos;
      void main(){
        vec2 cell=vec2((pos.x+pos.z)*7., pos.y*5.);
        float light=fract(sin(dot(floor(cell),vec2(41.31,13.21)))*1214.);
        vec2 edge=abs(fract(cell)-.5);
        float windows=(1.-smoothstep(.22,.35,max(edge.x,edge.y)))*step(.39,light);
        float face=.045+.05*side.z+.028*side.x;
        vec3 glass=vec3(.006,.016,.038)+tint*(face+windows*.72);
        gl_FragColor=vec4(side.y>.5?tint:glass,1.);
        #include <colorspace_fragment>
      }`,
  }))
  const plates = mesh(basic()), caps = mesh(basic()), beams = mesh(basic()), lights = mesh(basic())
  const base = new T.Mesh(box, new T.MeshBasicMaterial({ color: '#0e1c32' }))
  base.scale.set(53.45,.36,7.45)
  base.position.y = -.235
  world.add(base)
  const grid = new T.GridHelper(130,130,0x254565,0x254565)
  grid.position.y = -.45
  grid.material.transparent = true
  grid.material.opacity = .32
  world.add(grid)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const tmp = new T.Object3D()
  const height = (n: number) => Math.sqrt(n) * .48
  const xyz = city.days.map(d => new T.Vector3(d.week - 26, height(d.count), d.row - 3))
  const path = new T.Line(new T.BufferGeometry().setFromPoints(
    xyz.slice(city.streak.start,city.streak.start+city.streak.length).map(p =>
      p.clone().add(new T.Vector3(0,.36,0)))),
    new T.LineBasicMaterial({ color: 0xffffff }))
  world.add(path)
  const snow = new T.Points(new T.BufferGeometry().setAttribute('position',
    new T.Float32BufferAttribute(Array.from({ length: 2400 }, (_,i) =>
      (Math.random() - .5) * [66, 24, 22][i%3]), 3)),
    new T.PointsMaterial({ color: 0xdaecff, size: .055, transparent: true, opacity: .68 }))
  world.add(snow)
  let shot: Shot, start = false, hidden = new Set<number>()
  let active = new Set<number>()
  function draw() {
    const single = shot.scene === 'single'
    base.visible = !single
    path.visible = active.size === city.streak.length && active.has(city.streak.start)
    snow.visible = shot.scene === 'night'
    for (const d of city.days) {
      const { i } = d, { x, y, z } = xyz[i]
      const visible = (!single || !i) && !hidden.has(d.district)
      const focus = active.has(i)
      const color = new T.Color(districts[focus && shot.accent !== undefined ? shot.accent : d.district].color)
      if (active.size && !focus) color.multiplyScalar(.15)
      function place(m: T.InstancedMesh, center: number, w: number, h: number, tint: T.Color, show = true) {
        tmp.position.set(x, center, z)
        if (visible && show) tmp.scale.set(w,h,w)
        else tmp.scale.setScalar(0)
        tmp.updateMatrix()
        m.setMatrixAt(i, tmp.matrix)
        m.setColorAt(i, tint)
      }
      place(plates, -.025, .94, .05, color.clone().multiplyScalar(d.count ? .54 : .05))
      place(blocks, y/2, .73, y, color, y > 0)
      place(caps, y+.024, .76, .048, color, y > 0)
      const mark = !single && (city.beacons.has(i) || (focus && active.size === 1))
      place(beams, y+.72, .022, 1.36, color, mark)
      place(lights, y+1.44, .14, .14, color.clone().lerp(new T.Color('white'), .6), mark)
    }
    for (const m of [blocks, plates, caps, beams, lights]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
      m.boundingSphere = null
    }
  }
  const target = new T.Vector3(), eye = new T.Vector3(), oldEye = new T.Vector3(), oldTarget = new T.Vector3()
  let progress = 1
  function frame(cut: boolean) {
    const portrait = camera.aspect < 1
    const focus = shot.focus
    const near = shot.scene === 'street' || (shot.scene === 'night' && focus.length)
    oldEye.copy(camera.position)
    oldTarget.copy(orbit.target)
    if (shot.scene === 'single') {
      target.copy(xyz[0]).multiply(new T.Vector3(1,.52,1))
      eye.copy(target).add(new T.Vector3(4,2.6,10))
    } else if (near) {
      target.copy(xyz[focus[Math.floor(focus.length/2)]])
      target.y *= .72
      const block = focus.length > 1
      eye.copy(target).add(block ? new T.Vector3(4,14,6) : new T.Vector3(6,10,portrait ? 12 : 8))
    } else {
      target.set(0,1.7,0)
      if (start) target.set(portrait ? 4 : -6,portrait ? 4 : 2,portrait ? -1 : 7)
      const angle = portrait ? 1.36 : (start ? .86 : .45)
      const distance = start ? (portrait ? 36 : 31) :
        portrait ? Math.max(69, 31/camera.aspect) : Math.max(38, 80/camera.aspect)
      eye.set(Math.sin(angle), portrait ? .69 : .49, Math.cos(angle)).multiplyScalar(distance).add(target)
    }
    progress = cut || reduced.matches ? 1 : 0
    if (progress) move()
  }
  function move() {
    const t = progress ** 2 * (3 - 2 * progress)
    orbit.target.lerpVectors(oldTarget, target, t)
    camera.position.lerpVectors(oldEye, eye, t)
    camera.lookAt(orbit.target)
  }
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    if (shot && !orbit.enabled) frame(true)
  }
  resize()
  window.addEventListener('resize', resize)
  const ray = new T.Raycaster()
  function pick(event: PointerEvent) {
    if (!orbit.enabled) return
    ray.setFromCamera(new T.Vector2(event.clientX / canvas.clientWidth * 2 - 1,
      1 - event.clientY / canvas.clientHeight * 2), camera)
    const hit = ray.intersectObjects([blocks,plates,caps])[0]?.instanceId
    if (hit !== undefined && !hidden.has(city.days[hit].district)) inspect(hit)
  }
  canvas.onpointermove = e => { if (!e.buttons && e.pointerType === 'mouse') pick(e) }
  canvas.onpointerup = pick
  return {
    show(next: Shot, mode: 'intro' | 'film' | 'explore', cut = false) {
      shot = next
      start = mode === 'intro'
      active = new Set(next.focus)
      hidden.clear()
      orbit.enabled = mode === 'explore'
      draw()
      frame(cut || orbit.enabled)
      if (orbit.enabled) orbit.update()
    },
    toggle(index: number) {
      if (hidden.has(index)) hidden.delete(index)
      else hidden.add(index)
      draw()
    },
    render(delta: number) {
      if (!orbit.enabled && progress < 1) {
        progress = Math.min(1, progress + delta/1.85)
        move()
      }
      if (snow.visible && !reduced.matches) snow.position.y = 6 - (6 - snow.position.y + delta*.45) % 6
      renderer.render(world,camera)
    },
  }
}
