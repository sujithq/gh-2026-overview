import './style.css'
import { type City, format, monthName, printWidth, rank, top, transform } from './data'
import { districts, displayName, modelLabel, username, year } from './config/districts'
import { modelURL, scene } from './scene'
import { Sound } from './sound'
import { duration, landing, printDuration, tail, timeline, visits, type Stop } from '../story/timeline'

const el = (id: string) => document.getElementById(id)!
function button(parent: HTMLElement, text: string, action: () => void) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  parent.append(b)
  return b
}
function error(reason: unknown) {
  el('error').hidden = false
  el('error').textContent = `Playback unavailable: ${String(reason)}. Reload to retry.`
}
window.addEventListener('unhandledrejection', event => error(event.reason))
document.title = `Skyline ${year} · The City of Commits`
el('year').textContent = String(year)
el('owner').textContent = displayName.toUpperCase()
fetch(`${import.meta.env.BASE_URL}data/${year}.json`).then(response => {
  if (!response.ok) throw Error('Calendar missing')
  return response.json()
}).then(snapshot => {
  if (snapshot.username !== username || snapshot.year !== year) throw Error('Calendar does not match this film')
  run(transform(snapshot))
}).catch(error)

function run(city: City) {
  const canvas = document.querySelector('canvas')!, nav = document.querySelector('nav')!
  const question = el('question'), help = el('help'), explore = el('explore'), info = el('info')
  const caption = el('caption'), flat = el('flat')
  const download = document.querySelector<HTMLAnchorElement>('#download')!
  download.href = modelURL
  let printing = false
  let lastInspected = -1
  let chapters = timeline(city)
  let chapter = 0, line = 0, version = 0, begins = Infinity
  let paused = false, muted = false, captions = true, waiting = false, resumeAfterHelp = false
  let mode: 'intro' | 'film' | 'explore' = 'intro'
  let sound: Sound
  const cue = () => chapters[chapter].cues[line]
  const inspect = (i: number) => {
    if (lastInspected === i && !info.hidden) return
    lastInspected = i
    const day = city.days[i]
    info.hidden = false
    info.textContent = `${format(day.date)} · ${day.count} contributions\n` +
      top(day.repos).slice(0,3).map(([repo,n]) => `${repo} · ${n}`).join('\n')
  }
  const view = scene(canvas,city,inspect)
  if (!view) {
    canvas.hidden = true
    flat.hidden = false
    const grid = document.createElement('div'), table = document.createElement('table')
    grid.style.gridTemplateColumns = `repeat(${city.weeks.length},minmax(9px,1fr))`
    table.createCaption().textContent = `Daily activity · ${year}`
    table.insertAdjacentHTML('beforeend','<tr><th>Date</th><th>Contributions</th><th>District</th></tr>')
    for (const d of city.days) {
      const cell = button(grid,'', () => inspect(d.i))
      cell.setAttribute('aria-label', `${d.date}: ${d.count}`)
      cell.style.gridArea = `${d.row+1} / ${d.week+1}`
      cell.style.background = districts[d.district].color
      cell.style.opacity = String(.1 + .9*Math.sqrt(d.count/(city.days[city.peaks[0]]?.count ?? 1)))
      const row = table.insertRow()
      for (const value of [d.date,d.count,districts[d.district].name]) row.insertCell().textContent = String(value)
    }
    flat.append(grid,table)
  }
  el('date').textContent = `Data as of ${city.asOf}`
  const seconds = Math.round(duration)
  el('runtime').textContent = `${Math.floor(seconds/60)} MIN ${String(seconds%60).padStart(2,'0')} SEC   /   INTERACTIVE FILM   /   SOUND ON`
  const overview = chapters[1].cues[0].shot
  view?.show(overview,mode,true)
  function controls() {
    const free = mode === 'explore'
    download.hidden = !free
    el('intro').hidden = mode !== 'intro'
    el('title').hidden = free || waiting
    nav.hidden = false
    explore.hidden = !free
    question.hidden = !waiting
    help.hidden = info.hidden = caption.hidden = true
    el('free').textContent = free ? 'Replay' : 'Explore'
    el('pause').textContent = paused ? 'Play' : 'Pause'
    el('cc').setAttribute('aria-pressed',String(captions || muted))
    el('mute').textContent = muted ? 'Unmute' : 'Mute'
    for (const id of ['pause','prev','next','cc','track']) el(id).hidden = free
    document.body.dataset.mode = mode
  }
  function begin() {
    sound ??= new Sound()
    void sound.context.resume()
    paused = false
    sound.stop()
    version++
    waiting = false
    printing = false
    flat.querySelectorAll('.off,.lit').forEach(b=>b.classList.remove('off','lit'))
    flat.querySelectorAll('tr[hidden]').forEach(row=>row.removeAttribute('hidden'))
    begins = Infinity
  }
  function play(index: number, part = 0, cut = false) {
    if (index >= chapters.length) return roam()
    begin()
    mode = 'film'
    chapter = Math.max(0,index)
    line = part
    controls()
    const { shot,file } = cue(), current = version
    if (shot.scene === 'night') void view?.preparePrint()
    el('chapter').textContent = `${String(chapter+1).padStart(2,'0')}  /  ${chapters[chapter].title}`
    el('label').textContent = shot.label
    el('detail').textContent = shot.detail
    el('track').style.setProperty('--progress', `${(chapter+line/2)/chapters.length*100}%`)
    document.body.dataset.season = shot.scene === 'night' ? 'night' : String(Math.floor((city.days[shot.focus[0]]?.month ?? 0)/3))
    view?.show(shot,mode,cut || (!chapter && !line))
    if (!view) Array.from(flat.firstElementChild!.children).forEach((b,i) =>
      b.classList.toggle('lit',shot.focus.includes(i)))
    const now = sound.context.currentTime
    sound.wind.gain.setTargetAtTime(shot.scene === 'night' ? .09 : 0,now,.6)
    if (!chapter && !line) [220,330,440].forEach((f,i) => sound.tone(f,now+i*.28,1,.045))
    if (shot.scene === 'street') sound.tone(880,now+landing-.52,1.25,.028)
    sound.load(file).then(buffer => {
      if (version !== current) return
      begins = sound.context.currentTime + landing
      sound.play(buffer,begins)
    })
  }
  function advance() {
    if (chapter === chapters.length-1 && line === 1 && !printing) {
      printing = true
      begins = Infinity
      const current = version
      Promise.resolve(view?.preparePrint()).then(() => {
        if (current !== version) return
        view?.printModel()
        el('label').textContent = 'Made to print'
        el('detail').textContent = `${modelLabel} · ${printWidth(city)} × 28.5 × ${city.total ? 35 : 10} mm`
        el('track').style.setProperty('--progress','100%')
        download.hidden = false
        begins = sound.context.currentTime
        sound.tone(523.25,begins,2.8,.035)
      })
      return
    }
    if (line === 0) play(chapter,1)
    else play(chapter+1)
  }
  function stop(kind: Stop) {
    waiting = true
    controls()
    question.replaceChildren()
    const heading = document.createElement('h2')
    heading.textContent = { route: 'Where should we land first?', month: 'Which month was busiest?',
      streak: 'Find the longest streak' }[kind]
    question.append(heading)
    const choices = document.createElement('div')
    question.append(choices)
    const answer = (correct: boolean, reveal: string) => {
      heading.textContent = `${correct ? 'Right' : 'The answer'} · ${reveal}`
      choices.replaceChildren()
      button(choices,'Continue →',advance).focus()
      skip.hidden = true
    }
    if (kind === 'route') {
      for (const key of Object.keys(visits)) {
        const d = districts[visits[key]]
        button(choices,d.name,() => {
          chapters = timeline(city,key)
          advance()
        }).style.borderColor = d.color
      }
    } else if (kind === 'month') {
      const best = rank(city.months)[0]
      for (const month of rank(city.months).slice(0,3).sort((a,b)=>b-a)) {
        button(choices,monthName(month),() => answer(city.months[month] === city.months[best], monthName(best)))
      }
    } else {
      const { start, length } = city.streak
      const end = start+length-1
      const dates = (a: number,b: number) => `${format(city.days[a].date)} – ${format(city.days[b].date)}`
      for (const [a,b] of [[start,start+Math.floor(length/2)],[start,end],[start+Math.floor(length/3),end]]) {
        button(choices,dates(a,b),() => answer(a === start && b === end, dates(start,end)))
      }
    }
    const skip = button(question,'Skip →',advance)
    choices.querySelector('button')!.focus()
  }
  function roam() {
    begin()
    mode = 'explore'
    controls()
    view?.show({ ...overview, scene: 'night' },mode)
    document.body.dataset.season = 'night'
    explore.innerHTML = `<small>FREE EXPLORE</small><h2>${city.total.toLocaleString('en-US')} contributions</h2>
      <p>${city.total ? `${monthName(rank(city.months)[0])} led · ${city.streak.length} ${city.streak.length === 1 ? 'day' : 'days'} in a row` : 'No active days'}</p>`
    const details = document.createElement('details')
    details.innerHTML = '<summary>Districts & top repositories</summary>'
    const list = document.createElement('div')
    districts.forEach((d,i) => {
      const toggle = button(list,d.name,() => {
        view?.toggle(i)
        toggle.classList.toggle('off')
        toggle.setAttribute('aria-pressed',String(!toggle.classList.contains('off')))
        if (!view) city.days.forEach(day => {
          if (day.district !== i) return
          flat.firstElementChild!.children[day.i].classList.toggle('off')
          flat.querySelector('table')!.rows[day.i+1].hidden = toggle.classList.contains('off')
        })
      })
      toggle.style.color = d.color
      toggle.setAttribute('aria-pressed','true')
    })
    const ranking = document.createElement('p')
    ranking.textContent = city.repos.map(([r,n])=>`${r} · ${n}`).join('\n')
    details.append(list,ranking)
    explore.append(details)
    if (view) {
      explore.append('Drag to orbit · Scroll or pinch to zoom · Tap a roof')
      const date = document.createElement('input')
      date.type = 'date'
      date.min = date.value = city.days[0].date
      date.max = city.days.at(-1)!.date
      const label = document.createElement('label')
      label.append('Inspect day ',date)
      date.onchange = () => {
        const day = city.days.find(d=>d.date === date.value)
        if (day) inspect(day.i)
      }
      explore.append(label)
    }
  }
  function pause() {
    paused = !paused
    if (paused) void sound.context.suspend()
    else void sound.context.resume()
    el('pause').textContent = paused ? 'Play' : 'Pause'
  }
  function menu() {
    if (!help.hidden) {
      help.hidden = true
      question.hidden = !waiting
      if (resumeAfterHelp) pause()
      const focus = waiting ? question.querySelector('button:not([hidden])') : el('menu')
      if (focus instanceof HTMLElement) focus.focus()
      return
    }
    resumeAfterHelp = !paused && !waiting && mode === 'film'
    if (resumeAfterHelp) pause()
    help.hidden = false
    caption.hidden = question.hidden = true
    help.innerHTML = '<h2>Chapters</h2><p>Space / P · Pause &nbsp; M · Mute &nbsp; C · Captions &nbsp; ← → · Chapters &nbsp; E · Explore &nbsp; ? · Help</p>'
    chapters.forEach((ch,i) => button(help,`${i+1} · ${ch.title}`,()=>play(i,0,true)))
    button(help,'Close',menu).focus()
  }
  el('start').onclick = () => play(0)
  el('wander').onclick = roam
  el('free').onclick = () => mode === 'explore' ? play(0) : roam()
  el('prev').onclick = () => play(chapter-1,0,true)
  el('next').onclick = () => play(chapter+1,0,true)
  el('pause').onclick = () => { if (help.hidden) pause() }
  el('menu').onclick = menu
  el('mute').onclick = () => {
    muted = !muted
    sound.master.gain.value = muted ? 0 : 1
    el('mute').textContent = muted ? 'Unmute' : 'Mute'
    el('cc').setAttribute('aria-pressed',String(captions || muted))
  }
  el('cc').onclick = () => {
    captions = !captions
    el('cc').setAttribute('aria-pressed',String(captions || muted))
  }
  window.onkeydown = event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
    const key = event.key.toLowerCase()
    if (event.target instanceof HTMLInputElement) return
    if (!help.hidden && key === 'tab') {
      const buttons = Array.from(help.querySelectorAll('button'))
      const edge = event.shiftKey ? buttons[0] : buttons.at(-1)
      if (document.activeElement === edge) {
        event.preventDefault()
        const destination = event.shiftKey ? buttons.at(-1) : buttons[0]
        destination?.focus()
      }
      return
    }
    if (key === 'e') return roam()
    if (mode === 'intro') return
    if (key === 'escape' && !help.hidden) return menu()
    if (key === ' ' && (waiting || !help.hidden) && event.target instanceof HTMLButtonElement) return
    const keys: Record<string,string> = { ' ': 'pause', p:'pause', m:'mute', c:'cc',
      arrowleft:'prev', arrowright:'next', '?':'menu' }
    if (keys[key] && !el(keys[key]).hidden) {
      event.preventDefault()
      el(keys[key]).click()
    }
  }
  let last = performance.now()
  function tick(now: number) {
    const delta = paused ? 0 : (now-last)/1000
    last = now
    view?.render(delta)
    if (mode === 'film' && !waiting && help.hidden && begins !== Infinity) {
      const t = sound.context.currentTime - begins, current = cue()
      if (printing) {
        if (t >= printDuration) roam()
        requestAnimationFrame(tick)
        return
      }
      const text = current.captions.findLast(c => c.at <= t)?.text
      caption.hidden = !text || t >= current.duration || !(captions || muted)
      if (text && caption.textContent !== text) caption.textContent = text
      if (t >= current.duration + tail) {
        if (current.stop) stop(current.stop)
        else advance()
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
