export class Sound {
  context = new AudioContext()
  master = this.context.createGain()
  score = this.context.createGain()
  wind = this.context.createGain()
  voice?: AudioBufferSourceNode
  cache = new Map<string, Promise<AudioBuffer>>()

  constructor() {
    const ctx = this.context
    this.master.connect(ctx.destination)
    this.score.connect(this.master)
    this.score.gain.value = .15
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1
    const air = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    air.buffer = noise
    air.loop = true
    filter.frequency.value = 420
    this.wind.gain.value = 0
    air.connect(filter).connect(this.wind).connect(this.master)
    air.start()
    let next = 0, bar = 0
    setInterval(() => {
      if (ctx.state !== 'running' || next > ctx.currentTime + .25) return
      next = Math.max(next, ctx.currentTime)
      const bass = [110, 82.41, 98, 73.42][bar++ % 4]
      for (const ratio of [1, 1.5, 2, 3]) this.tone(bass*ratio, next, 6, .12, this.score)
      this.tone([440, 493.88, 659.25][Math.floor(Math.random()*3)], next+2, 3, .06, this.score)
      next += 4
    }, 120)
  }

  tone(hz: number, at: number, duration: number, volume: number, bus = this.master) {
    const wave = this.context.createOscillator(), gain = this.context.createGain()
    wave.frequency.value = hz
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + duration*.24)
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration)
    wave.connect(gain).connect(bus)
    wave.start(at)
    wave.stop(at+duration)
  }

  load(file: string) {
    if (!this.cache.has(file)) this.cache.set(file, this.decode(file))
    return this.cache.get(file)!
  }

  private async decode(file: string) {
    const read = async (name: string) => {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${name}`)
      if (!response.ok) throw Error(`Missing narration: ${name}`)
      return this.context.decodeAudioData(await response.arrayBuffer())
    }
    if (new Audio().canPlayType('audio/ogg; codecs="opus"')) {
      try {
        return await read(file.replace(/\.mp3$/, '.ogg'))
      } catch (error) {
        console.warn('Opus unavailable, using MP3', error)
      }
    }
    return read(file)
  }

  play(buffer: AudioBuffer, at: number) {
    this.voice = this.context.createBufferSource()
    this.voice.buffer = buffer
    this.voice.connect(this.master)
    this.voice.start(at)
    this.score.gain.setTargetAtTime(.065, at-.18, .075)
    this.score.gain.setTargetAtTime(.15, at+buffer.duration, .25)
  }

  stop() {
    this.voice?.stop()
    this.voice = undefined
    this.score.gain.cancelScheduledValues(this.context.currentTime)
    this.score.gain.setTargetAtTime(.15, this.context.currentTime, .2)
  }
}
