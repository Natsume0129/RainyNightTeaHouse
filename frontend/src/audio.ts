// All sounds are synthesized locally and unlocked by the first user gesture.
export class TeaHouseAudio {
  private ctx?: AudioContext
  private master!: GainNode
  private calm!: GainNode
  private tense!: GainNode
  private effects!: GainNode
  private noise!: AudioBuffer
  private timer?: number
  private beat = 0
  private muted = false
  private urgent = false
  private ambience!: GainNode

  unlock = () => {
    if (!window.AudioContext) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const ctx = this.ctx = new AudioContext()
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.48
    this.master.connect(ctx.destination)
    this.calm = this.channel(this.urgent ? 0 : 1)
    this.tense = this.channel(this.urgent ? 1 : 0)
    this.effects = this.channel(1)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const rain = ctx.createBufferSource()
    rain.buffer = this.noise
    rain.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1450
    this.ambience = this.channel(.10)
    rain.connect(filter).connect(this.ambience)
    const wind = ctx.createOscillator(), depth = ctx.createGain()
    wind.frequency.value = .087
    depth.gain.value = 310
    wind.connect(depth).connect(filter.frequency)
    wind.start()
    rain.start()
    this.timer = window.setInterval(this.phrase, 600)
    this.phrase()
  }

  private channel(value: number) {
    const node = this.ctx!.createGain()
    node.gain.value = value
    node.connect(this.master)
    return node
  }

  private sound(out: GainNode, frequency: number, duration: number, volume: number,
                end = frequency, delay = 0, attack = .007) {
    const ctx = this.ctx!, at = ctx.currentTime + delay
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(volume, at + attack)
    amp.gain.exponentialRampToValueAtTime(.0001, at + duration)
    amp.connect(out)
    const tone = frequency ? ctx.createOscillator() : ctx.createBufferSource()
    if (tone instanceof OscillatorNode) {
      tone.frequency.setValueAtTime(frequency, at)
      tone.frequency.exponentialRampToValueAtTime(end, at + duration)
    } else tone.buffer = this.noise
    tone.connect(amp)
    tone.start(at)
    tone.stop(at + duration)
  }

  private phrase = () => {
    if (!this.ctx || this.ctx.state !== 'running') return
    const n = this.beat++ % 32
    // Sparse drops off the edge of the roof, independent from the score.
    if (Math.random() < .27) {
      const pitch = 860 + Math.random() * 480
      this.sound(this.ambience, pitch, .095, .12, pitch * 1.58, Math.random() * .5)
    }
    const note = [147,0,220,294,0,0,330,0,294,0,220,0,165,0,0,0,
      196,0,220,0,330,294,0,0,392,0,330,0,220,0,0,0][n]
    if (note) {
      this.sound(this.calm, note, 4, .12)
      this.sound(this.calm, note * 2.003, 1.6, .058)
      this.sound(this.calm, note * 3, .8, .025)
    }
    if (n % 8 !== 5 && n % 8 !== 7) {
      this.sound(this.tense, 126, .55, n % 4 ? .14 : .26, 46)
      this.sound(this.tense, 0, .074, n % 4 ? .02 : .04)
    }
    if (n % 4 === 2) this.sound(this.tense, 152, .28, .13, 60, .31)
    if (n % 4 === 0) {
      const pitch = [330,294,262,220,392,330,294,220][n / 4]
      this.sound(this.tense, pitch, 3.3, .085, pitch * 1.005, 0, .36)
      this.sound(this.tense, pitch * 2, 2.6, .025, pitch * 2.018, 0, .21)
    }
  }

  mute(muted: boolean) {
    this.muted = muted
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : .48, this.ctx.currentTime, .03)
  }

  mix(urgent: boolean, reset = false) {
    if (urgent === this.urgent && !reset) return
    this.urgent = urgent
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (reset) {
      this.effects.disconnect()
      this.effects = this.channel(1)
      this.beat = 0
    }
    for (const track of [this.tense, this.calm]) {
      const gain = track.gain
      const current = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(current, now)
      gain.linearRampToValueAtTime(Number((track === this.tense) === urgent), now + (reset ? 0 : 1.5))
    }
  }

  cue(kind: string) {
    if (!this.ctx || this.muted) return
    const fx = this.effects
    switch (kind) {
      case 'SELECT':
        this.sound(fx, 664, .10, .055, 590)
        break
      case 'PAGE':
        this.sound(fx, 0, .28, .035, 0, 0, .07)
        this.sound(fx, 294, .46, .055, 292, .07)
        break
      case 'SENT':
        this.sound(fx, 392, .18, .075)
        this.sound(fx, 587, .25, .055, 587, .063)
        break
      case 'QUESTION':
        this.sound(fx, 220, .42, .10, 216)
        this.sound(fx, 330, .65, .072, 330, .1)
        break
      case 'TESTIFY':
      case 'WITHHOLD':
        this.sound(fx, 293, .28, .075)
        this.sound(fx, kind === 'TESTIFY' ? 440 : 196, .7, .082, kind === 'TESTIFY' ? 440 : 196, .12)
        break
      case 'HOLD':
        this.sound(fx, 126, 1.15, .22, 63)
        this.sound(fx, 188, .95, .13, 94, .14)
        break
      case 'RELEASED':
      case 'DISMISSED': {
        const ending = kind === 'RELEASED' ? [293.66, 440, 587.33] : [220, 196, 146.83]
        ending.forEach((note,i) => {
          this.sound(fx, note, 2.5, .13, note, i * .19)
          this.sound(fx, note * 2.002, 1.3, .045, note * 2, i * .19)
        })
        break
      }
      case 'EXTINGUISHED':
        this.sound(fx, 0, 1.35, .094, 0, 0, .08)
        this.sound(fx, 162, .35, .18, 63)
        break
      case 'DRAW':
      case 'SHEATHE':
        this.sound(fx, 0, .32, .1)
        this.sound(fx, kind === 'DRAW' ? 1250 : 1980, .86, .12, kind === 'DRAW' ? 2010 : 920)
        this.sound(fx, 2854, .85, .07, 2891, .09)
        break
      case 'SILVER':
        this.sound(fx, 235, .15, .3, 75)
        this.sound(fx, 1466, .83, .14)
        this.sound(fx, 2191, .62, .08, 2191, .11)
        break
      case 'BEAM_UP':
      case 'BEAM_DOWN':
        this.sound(fx, 0, .55, .064, 0, 0, .18)
        this.sound(fx, 220, .28, .33, 73, .47)
        break
      case 'FIRE':
        this.sound(fx, 289, .8, .36, 135)
        this.sound(fx, 0, 1.64, .13, 0, .1, .21)
        for (let i = 0; i < 12; i++) this.sound(fx, 0, .04, .092, 0, i * .103)
        break
      case 'REPORT':
        this.sound(fx, 1174, .74, .08)
        this.sound(fx, 1760, .66, .07, 1760, .1)
    }
  }
  close() {
    window.clearInterval(this.timer)
    void this.ctx?.close()
    this.ctx = undefined
  }
}
