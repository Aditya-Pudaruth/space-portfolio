import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { destinations } from '../content'
import type { DestinationId } from '../content'
import { PauseIcon } from './Icons'
import { neighborhoods } from '../scene/OrbitalMechanics'

interface Props {
  id: DestinationId
  ready: boolean
  paused: boolean
  reducedMotion: boolean
  onViewport: (element: HTMLDivElement | null) => void
  onBegin: (time: number) => void
  onMove: (radians: number, time: number) => void
  onEnd: (time: number, cancelled: boolean) => void
  onNudge: (radians: number) => void
  onTogglePause: () => void
}

export default function PlanetFocus({ id, ready, paused, reducedMotion, onViewport, onBegin, onMove, onEnd, onNudge, onTogglePause }: Props) {
  const destination = destinations.find(item => item.id === id)!
  const hintId = useId()
  const viewport = useRef<HTMLDivElement | null>(null)
  const pointer = useRef<{ id: number; startX: number; startY: number; x: number; started: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  const bindViewport = useCallback((element: HTMLDivElement | null) => {
    viewport.current = element
    onViewport(element)
  }, [onViewport])

  const finish = useCallback((time: number, cancelled: boolean) => {
    const active = pointer.current
    if (!active) return
    pointer.current = null
    onEnd(time, cancelled)
    setDragging(false)
    if (viewport.current?.hasPointerCapture(active.id)) viewport.current.releasePointerCapture(active.id)
  }, [onEnd])

  useEffect(() => {
    if (!ready) finish(performance.now(), true)
  }, [ready, finish])

  useEffect(() => {
    const blur = () => finish(performance.now(), true)
    const visibility = () => { if (document.hidden) blur() }
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
      if (pointer.current) { pointer.current = null; onEnd(performance.now(), true) }
    }
  }, [finish, onEnd])

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = pointer.current
    if (!active || active.id !== event.pointerId) return
    if (!active.started) {
      const dx = Math.abs(event.clientX - active.startX), dy = Math.abs(event.clientY - active.startY)
      if (dx < 6 || dx <= dy * 1.15) return
      active.started = true
      setDragging(true)
    }
    const radians = (event.clientX - active.x) / Math.max(event.currentTarget.clientWidth, 1) * Math.PI * 2
    onMove(radians, event.timeStamp)
    active.x = event.clientX
  }

  return <aside className="planet-focus" aria-label={`${destination.planet} close-up`}>
    <div ref={bindViewport} className={`planet-focus-viewport ${dragging ? 'is-dragging' : ''} ${!ready ? 'is-loading' : ''}`}
      role="group" tabIndex={ready ? 0 : -1} aria-label={`Rotate ${destination.planet}`} aria-describedby={hintId} aria-busy={!ready}
      onPointerDown={event => {
        if (!ready || !event.isPrimary || event.button !== 0 || pointer.current) return
        if (event.pointerType === 'mouse') { event.preventDefault(); event.currentTarget.focus({ preventScroll: true }) }
        event.currentTarget.setPointerCapture(event.pointerId)
        const started = event.pointerType === 'mouse'
        pointer.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, started }
        setDragging(started)
        onBegin(event.timeStamp)
      }}
      onPointerMove={move}
      onPointerUp={event => {
        if (pointer.current?.id !== event.pointerId) return
        if (pointer.current.started) move(event)
        finish(event.timeStamp, false)
      }}
      onPointerCancel={event => { if (pointer.current?.id === event.pointerId) finish(event.timeStamp, true) }}
      onLostPointerCapture={event => { if (pointer.current?.id === event.pointerId) finish(event.timeStamp, true) }}
      onKeyDown={event => {
        if (!ready || event.altKey || event.ctrlKey || event.metaKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault()
        onNudge(event.key === 'ArrowLeft' ? -0.3 : 0.3)
      }}>
      {!ready && <div className="planet-focus-loading" role="status"><span className="loading-orbit" aria-hidden="true" />Preparing {destination.planet}…</div>}
    </div>
    <div className="planet-focus-caption"><span>{destination.planet}</span><button onClick={onTogglePause} disabled={reducedMotion || !ready} aria-pressed={paused} aria-label={reducedMotion ? 'Reduced motion is on' : `${paused ? 'Resume' : 'Pause'} planet and orbital motion`}><PauseIcon paused={paused} />{reducedMotion ? 'Reduced motion' : paused ? 'Resume motion' : 'Pause motion'}</button></div>
    <p id={hintId} className="planet-focus-hint">Drag left or right to rotate. Arrow keys also work.</p>
    <p className="planet-focus-neighborhood" aria-label="Moons and satellites">
      {neighborhoods[id].moons.map(moon => moon.name).join(' · ')}{id === 'about' ? ' · 3 artificial satellites' : ''}
      <a href="./texture-credits.html#orbital-systems" target="_blank" rel="noreferrer">Illustrative distances · about the orbits</a>
    </p>
  </aside>
}
