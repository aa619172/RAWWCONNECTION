import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { visualizerBands, visualizerFPS, visualizerTraces } from './visualizerData'

const stride = visualizerBands + 1
const decoded = new Map<string, Uint8Array>()
function traceFor(track: string) {
  const cached = decoded.get(track)
  if (cached) return cached
  const encoded = visualizerTraces[track]
  if (!encoded) return null
  try {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
    if (!bytes.length || bytes.length % stride) return null
    decoded.set(track, bytes)
    return bytes
  } catch { return null }
}

// Visual-only analysis is precomputed from the identical MP3 files and sampled
// against HTMLMediaElement.currentTime. No AudioContext or output rerouting.
export function Equalizer({ audio, track, playing, catalogPreview }: {
  audio: RefObject<HTMLAudioElement|null>
  track: string | null
  playing: boolean
  catalogPreview: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const media = audio.current
    if (!canvas || !media) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, columns = 140, raf = 0
    let lastFrame = -1
    let lastState = ''
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const trace = track && catalogPreview ? traceFor(track) : null
    const count = trace ? trace.length / stride : 0

    function render(force = false) {
      if (!ctx || !canvas || !media || !w || !h) return
      const active = !!(playing && !media.paused && !media.ended && media.readyState >= 2 && trace && count)
      const state = active ? motion.matches ? 'reduced' : 'playing' : 'idle'
      const frame = state === 'playing' ? Math.max(0, Math.min(count-1, media.currentTime*visualizerFPS)) : 0
      const f = Math.floor(frame)
      // Only repaint at analysis cadence. No animation work during idle or reduced motion.
      if (!force && lastFrame === f && lastState === state) return
      lastFrame=f;lastState=state
      canvas.dataset.state = state
      canvas.dataset.frame = String(f)
      ctx.clearRect(0,0,w,h)
      const rows = Math.max(8, Math.floor(h/4.3))
      const pitch = h/rows
      const gap = Math.min(2.6, (w/columns)*.3)
      const columnWidth = Math.max(1,w/columns-gap)
      const remaining = Math.min(count-1, f+1)
      const ratio = frame-f
      const valueAt = (band:number) => {
        if (!trace || !count) return 0
        return (trace[f*stride+band]*(1-ratio)+trace[remaining*stride+band]*ratio)/255
      }
      const pulse = state==='playing' ? valueAt(visualizerBands) : 0
      if (state==='playing' && pulse>.05) {
        const glow = ctx.createLinearGradient(0,h*.24,0,h)
        glow.addColorStop(0,'rgba(0,100,255,0)')
        glow.addColorStop(1,`rgba(0,114,255,${.05+.21*pulse})`)
        ctx.fillStyle=glow
        ctx.fillRect(0,0,w,h)
      }
      for (let c=0;c<columns;c++) {
        // Four alternating spectral banks. Each repeats the same real frequency
        // data spatially, never introduces a random time-dependent animation.
        const u=c/Math.max(columns-1,1)*4
        const bank=Math.min(3,Math.floor(u))
        const fraction=u-bank
        const position=(bank%2===0?fraction:1-fraction)*(visualizerBands-1)
        const lo=Math.floor(position), hi=Math.min(visualizerBands-1,lo+1)
        const t=position-lo
        let level=0
        if (state==='playing') {
          level=valueAt(lo)*(1-t)+valueAt(hi)*t
          const accent = position<10 ? 1.17 : 1.05
          level=Math.min(1,level*accent*(1+.23*pulse))
        } else if (state==='reduced') level=.31
        else level=.09+.065*((c*13%11)/10)
        const lit = Math.min(rows,Math.max(1,Math.round(level*rows)))
        const x=c*w/columns+gap/2
        const cellHeight=Math.max(1.1,pitch-1.35)
        for (let row=0;row<rows;row++) {
          const y=h-(row+1)*pitch
          if (row>=lit) {
            ctx.fillStyle=state==='playing'?'rgba(15,49,90,.23)':'rgba(17,40,70,.17)'
          } else if (state!=='playing') {
            ctx.fillStyle=state==='reduced'?'rgba(44,119,217,.68)':'rgba(22,68,132,.52)'
          } else {
            const cap=row===lit-1
            if (cap) {
              ctx.fillStyle=`rgba(54,172,255,${.19+.26*pulse})`
              ctx.fillRect(x-1,y-.8,columnWidth+2,cellHeight+1.6)
              ctx.fillStyle=`rgba(${112+Math.round(pulse*73)},${196+Math.round(pulse*44)},255,${.79+.2*pulse})`
            } else {
              const k=row/Math.max(rows-1,1)
              ctx.fillStyle=`rgba(${12+Math.round(k*28)},${83+Math.round(k*74+pulse*26)},${188+Math.round(k*58)},${.77+.2*pulse})`
            }
          }
          ctx.fillRect(x,y,columnWidth,cellHeight)
        }
      }
    }
    const resize = () => {
      if (!canvas || !ctx) return
      const bounds=canvas.getBoundingClientRect()
      w=Math.max(1,bounds.width); h=Math.max(1,bounds.height)
      const dpr=Math.min(2,window.devicePixelRatio||1)
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0)
      columns=Math.min(140,Math.max(36,Math.floor(w/6)))
      render(true)
    }
    const run = () => {
      raf=0
      render()
      if (playing && trace && !motion.matches && !media.paused && !media.ended) raf=requestAnimationFrame(run)
    }
    const start = () => {
      if (raf) cancelAnimationFrame(raf)
      raf=0
      render(true)
      if (playing && trace && !motion.matches && !media.paused && !media.ended) raf=requestAnimationFrame(run)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    start()
    motion.addEventListener('change',start)
    for (const event of ['playing','pause','ended','seeked','emptied','waiting','error']) media.addEventListener(event,start)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      observer.disconnect()
      motion.removeEventListener('change',start)
      for (const event of ['playing','pause','ended','seeked','emptied','waiting','error']) media.removeEventListener(event,start)
    }
  },[audio,track,playing,catalogPreview])
  return <div className="equalizer-band" aria-hidden="true"><canvas ref={ref} className="equalizer-canvas" /></div>
}
