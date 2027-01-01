import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from 'react'
import { Glyph } from './glyphs.tsx'
import { Bar } from './kit/Bar.tsx'
import { Help } from './kit/Help.tsx'
import { Icon } from './kit/Icon.tsx'
import { clamp } from './kit/maths.ts'
import { recall, remember } from './kit/memory.ts'
import { share } from './kit/share.ts'
import { Sheet } from './kit/Sheet.tsx'
import { isSoundOff, watchSound } from './kit/sound.ts'
import { mix as only, parts, type Mix, type Part } from './parts.ts'
import { createScene, type Scene } from './scene.ts'
import { prepare, rest, setMix as hear, sleepAfter, startSound } from './sound.ts'

const names: Record<Part, string> = {
  rain: 'Rain',
  gutter: 'Gutter',
  wind: 'Wind',
  thunder: 'Thunder',
  frogs: 'Frogs',
  crickets: 'Crickets',
  owl: 'Owl',
  bell: 'Bell',
  pot: 'Pot',
  radio: 'Radio',
  fire: 'Fire',
  snore: 'Snores',
}

const evening = only({ rain: 0.55, gutter: 0.3, wind: 0.2, radio: 0.45, fire: 0.35 })
const moods: Array<[string, Mix]> = [
  ['Drizzle', only({ rain: 0.3, gutter: 0.35, wind: 0.15, crickets: 0.25, bell: 0.4 })],
  ['Kitchen', only({ rain: 0.45, pot: 0.5, radio: 0.55, fire: 0.55 })],
  ['Storm', only({ rain: 0.95, gutter: 0.5, wind: 0.7, thunder: 0.8 })],
  ['Night', only({ rain: 0.4, frogs: 0.35, crickets: 0.4, owl: 0.5, radio: 0.3 })],
]
const same = (a: Mix, b: Mix) => parts.every((part) => a[part] === b[part])

/** Mixes travel in the address, like #rain55-frogs40. */
const write = (mix: Mix) => parts.filter((part) => mix[part]).map((part) => part + Math.round(mix[part] * 100)).join('-')
function read(hash: string): Mix | null {
  const found = [...hash.matchAll(/([a-z]+)(\d{1,3})/g)].filter(([, part]) => parts.includes(part as Part))
  return found.length ? only(Object.fromEntries(found.map(([, part, n]) => [part, clamp(Number(n) / 100)]))) : null
}

const FADE = 150
const naps: Array<[string, number | null]> = [
  ['Never', null],
  ['15 minutes', 15],
  ['30 minutes', 30],
  ['45 minutes', 45],
  ['1 hour', 60],
  ['2 hours', 120],
]

/** A lamp in a window that fills up with light. Slide to set the level, or tap to turn it on and off. */
function Glass({ part, level, onChange, onTap }: { part: Part; level: number; onChange: (level: number) => void; onTap: () => void }) {
  const start = useRef<{ y: number; level: number; moved: boolean } | null>(null)
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { y: event.clientY, level, moved: false }
  }
  const slide = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current
    if (!from) return
    const up = from.y - event.clientY
    if (!from.moved && Math.abs(up) < 5) return
    from.moved = true
    onChange(Math.round(clamp(from.level + up / event.currentTarget.clientHeight / 0.8) * 20) / 20)
  }
  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current && !start.current.moved && event.type === 'pointerup') onTap()
    start.current = null
  }
  return (
    <label className="part">
      <input type="range" min="0" max="100" step="5" value={Math.round(level * 100)} onChange={(event) => onChange(Number(event.target.value) / 100)} />
      <span className="glass" data-on={level > 0 || undefined} style={{ '--level': level } as CSSProperties} onPointerDown={press} onPointerMove={slide} onPointerUp={letGo} onPointerCancel={letGo} onClick={(event) => event.preventDefault()}>
        <Glyph part={part} />
        <span className="light">
          <Glyph part={part} />
        </span>
      </span>
      <span className="name">{names[part]}</span>
    </label>
  )
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hole = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene>(null)
  const before = useRef<Mix>(evening)
  const [mix, setMix] = useState<Mix>(() => read(location.hash) ?? only(recall<Partial<Mix>>('mix', evening)))
  const [playing, setPlaying] = useState(false)
  const [touched, setTouched] = useState(false)
  const [idle, setIdle] = useState(false)
  const [timer, setTimer] = useState(false)
  const [help, setHelp] = useState(false)
  const [nap, setNap] = useState<{ minutes: number; until: number } | null>(null)
  const [left, setLeft] = useState(0)
  const [asleep, setAsleep] = useState(false)
  const [note, setNote] = useState('')
  const quiet = useSyncExternalStore(watchSound, isSoundOff)
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches)

  const change = (part: Part, level: number) => {
    setTouched(true)
    setMix((mix) => ({ ...mix, [part]: level }))
  }
  // Off and back on returns to the level it had.
  const toggle = (part: Part) => {
    setTouched(true)
    setMix((mix) => {
      if (mix[part]) before.current = { ...before.current, [part]: mix[part] }
      return { ...mix, [part]: mix[part] ? 0 : before.current[part] || 0.5 }
    })
  }

  useEffect(() => {
    // The first tap only starts the sound, wherever it lands.
    let ready = false
    let wait = 0
    const made = createScene(canvas.current!, hole.current!, () => document.querySelector('.bar')!.clientHeight, (part) => (ready || isSoundOff()) && toggle(part))
    scene.current = made
    const stop = startSound(() => {
      setPlaying(true)
      wait = window.setTimeout(() => (ready = true), 350)
    })
    return () => {
      clearTimeout(wait)
      scene.current = null
      made.dispose()
      stop()
    }
  }, [])

  useEffect(() => {
    scene.current?.set(mix)
    hear(mix)
    prepare(mix)
    remember('mix', mix)
  }, [mix])

  // The sleep timer. It's checked against the clock, because timers run late in the background.
  useEffect(() => {
    if (playing) sleepAfter(nap ? (nap.until - Date.now()) / 1000 : null)
    if (!nap) return
    const check = () => {
      const secs = Math.max(0, (nap.until - Date.now()) / 1000)
      setLeft(secs)
      scene.current?.darken(1 - clamp(secs / Math.min(FADE, nap.minutes * 12)))
      if (secs > 0) return
      setAsleep(true)
      setNap(null)
      rest()
    }
    check()
    const every = setInterval(check, 1000)
    return () => clearInterval(every)
  }, [nap, playing])

  // With nothing to do for a while, the controls get out of the picture's way.
  useEffect(() => {
    let wait = 0
    const wake = () => {
      clearTimeout(wait)
      setIdle(false)
      if (playing && !timer) wait = window.setTimeout(() => setIdle(true), 25000)
    }
    wake()
    for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) addEventListener(type, wake)
    return () => {
      clearTimeout(wait)
      for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) removeEventListener(type, wake)
    }
  }, [playing, timer])

  useEffect(() => {
    if (!note) return
    const wait = setTimeout(() => setNote(''), 3500)
    return () => clearTimeout(wait)
  }, [note])

  function chooseNap(minutes: number | null) {
    setNap(minutes ? { minutes, until: Date.now() + minutes * 60000 } : null)
    if (!minutes) scene.current?.darken(0)
    setTimer(false)
  }

  function wakeUp() {
    setAsleep(false)
    scene.current?.darken(0)
    sleepAfter(null)
  }

  async function send() {
    const heard = parts.filter((part) => mix[part]).map((part) => names[part].toLowerCase())
    const list = heard.length > 1 ? `${heard.slice(0, -1).join(', ')} and ${heard[heard.length - 1]}` : (heard[0] ?? 'silence')
    const result = await share(`A rainy evening under a tin roof, with ${list}.`, `${location.href.split('#')[0]}#${write(mix)}`)
    setNote(result === 'copied' ? 'Link to this mix copied.' : result === 'failed' ? 'That didn’t work here.' : '')
  }

  const minutes = Math.ceil(left / 60)
  const hint = quiet ? 'Sound is off. Turn it on at the top.' : !playing ? (touch ? 'Tap anywhere to hear the rain' : 'Click anywhere to hear the rain') : ''

  return (
    <div className="page" data-idle={(idle && !asleep) || undefined} data-asleep={asleep || undefined}>
      <canvas ref={canvas} className="view" role="img" aria-label="A clay house in the hills on a rainy evening. Grandfather is asleep on the porch and dinner is on the fire." />
      <Bar name="Tin Roof">
        <button type="button" className="tool" aria-label={nap ? `Sleep timer, ${minutes} minutes left` : 'Sleep timer'} title="Sleep timer" onClick={() => setTimer(true)}>
          {nap ? <span className="left">{minutes > 1 || left > 59 ? `${minutes}m` : `${Math.ceil(left)}s`}</span> : <Icon name="timer" />}
        </button>
        <button type="button" className="tool" aria-label="Share this mix" title="Share this mix" onClick={send}>
          <Icon name="share" />
        </button>
        <button type="button" className="tool" aria-label="Help" title="Help" onClick={() => setHelp(true)}>
          <Icon name="help" />
        </button>
      </Bar>
      <main className="porch">
        <div className="hole" ref={hole}>
          {hint && <p className="call">{hint}</p>}
          {playing && !touched && !hint && <p className="call later">Slide a sound, or tap the picture</p>}
        </div>
        <div className="moods" role="group" aria-label="Ready mixes">
          {moods.map(([name, mood]) => (
            <button key={name} type="button" aria-pressed={same(mix, mood)} onClick={() => setMix(mood)}>
              {name}
            </button>
          ))}
        </div>
        <div className="mixer" role="group" aria-label="How much of each sound">
          {parts.map((part) => (
            <Glass key={part} part={part} level={mix[part]} onChange={(level) => change(part, level)} onTap={() => toggle(part)} />
          ))}
        </div>
      </main>
      <p className="note" role="status">
        {note}
      </p>
      {idle && !asleep && <div className="veil" />}
      {asleep && (
        <button type="button" className="veil goodnight" onClick={wakeUp}>
          <span>Good night</span>
          <small>{touch ? 'Tap' : 'Click'} to bring back the rain</small>
        </button>
      )}
      <Sheet open={timer} title="Turn it all off after" onClose={() => setTimer(false)}>
        <div className="naps">
          {naps.map(([name, length]) => (
            <button key={name} type="button" aria-pressed={(nap?.minutes ?? null) === length} onClick={() => chooseNap(length)}>
              {name}
            </button>
          ))}
        </div>
        <p>The rain fades out over the last few minutes, and the lamps go out with it.</p>
      </Sheet>
      <Help
        open={help}
        title="How to listen"
        onClose={() => setHelp(false)}
        steps={[
          ['Mix sounds', 'Drag any glass slider up or down — or tap elements in the scene — to shape the rain, thunder, frogs, fire, and radio.'],
          ['Moods', 'Pick a preset at the top for an instant balance, then tune it to your taste.'],
          ['Sleep timer', 'Set the clock at the top to gently fade the evening to silence after you drift off.'],
        ]}
      />
    </div>
  )
}
