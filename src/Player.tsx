import { currency } from './catalog'

export type PlayerState = {
  index: number | null
  playing: boolean
  current: number
  duration: number
  volume: number
  error: string
}
export function time(value: number) {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
export function Player({ title, bpm, genre, position, total, state, onToggle, onSeek, onVolume, onClose, onPrevious, onNext, onLicense }: {
  title: string; bpm: number; genre: string; position: number; total: number; state: PlayerState; onToggle: () => void;
  onPrevious?: () => void; onNext?: () => void;
  onSeek: (value: number) => void; onVolume: (value: number) => void; onClose?: () => void; onLicense?: () => void
}) {
  return <section aria-label="Audio player" className="player-box">
    <div className="player-head"><div><strong>{title}</strong><small>{genre} · {bpm > 0 ? `~${bpm} BPM` : "BPM unconfirmed"} · {position} of {total}</small></div>
      <div className="player-transport">
        <button type="button" className="rc-button transport-step" onClick={onPrevious} disabled={!onPrevious} aria-label={`Previous ${genre} beat`} title={`Previous ${genre} beat`}>‹</button>
        <button type="button" className="rc-button primary" aria-label={state.playing ? "Pause current preview" : "Play current preview"} onClick={onToggle}>{state.playing ? 'Pause' : 'Play'}</button>
        <button type="button" className="rc-button transport-step" onClick={onNext} disabled={!onNext} aria-label={`Next ${genre} beat`} title={`Next ${genre} beat`}>›</button>
        {onLicense && <button className="rc-button" type="button" onClick={onLicense}>License beat</button>}
        {onClose && <button className="rc-button transport-step" type="button" onClick={onClose} aria-label="Close audio player">×</button>}
      </div>
    </div>
    <div className="player-slider"><span>{time(state.current)}</span>
      <input type="range" min={0} max={state.duration || 1} step={0.1} value={Math.min(state.current, state.duration || 1)} onChange={e => onSeek(Number(e.target.value))} aria-label="Playback position" disabled={!state.duration} />
      <span>{time(state.duration)}</span>
    </div>
    <label className="volume-label">Volume <input type="range" min={0} max={1} step={0.01} value={state.volume} onChange={e => onVolume(Number(e.target.value))} /></label>
    {state.error && <p className="rc-notice" role="alert">{state.error}</p>}
  </section>
}
export function DraftPrice({ value }: { value: number }) {
  return <span className="draft-price">{currency(value)} <small>draft</small></span>
}
