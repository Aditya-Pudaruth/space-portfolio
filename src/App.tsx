import { useCallback, useEffect, useRef, useState } from 'react'
import { celestialBodies, destinationFromHash, destinations } from './content'
import type { CelestialBodyId, DestinationId } from './content'
import { SolarScene } from './scene/SolarScene'
import type { LabelPosition, OverviewLayout } from './scene/SolarScene'
import SectionPage from './components/SectionPage'
import { Arrow, OrbitIcon, PauseIcon } from './components/Icons'

function canonicalizeLegacyRoute() {
  if (/^#\/?home$/.test(window.location.hash)) window.history.replaceState(window.history.state, '', '#/about')
}

export default function App() {
  const initialRoute = useRef(destinationFromHash())
  const host = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const bottomPanelRef = useRef<HTMLDivElement>(null)
  const lastOverviewLayout = useRef<OverviewLayout | null>(null)
  const scene = useRef<SolarScene | null>(null)
  const navigateRef = useRef<(id: DestinationId) => void>(() => {})
  const [page, setPage] = useState<DestinationId | null>(initialRoute.current)
  const [target, setTarget] = useState<DestinationId | null>(null)
  const [returning, setReturning] = useState(false)
  const returningRef = useRef(false)
  const overviewFocusFrame = useRef<number | null>(null)
  const lastRoute = useRef(window.location.href)
  const [progress, setProgress] = useState(0)
  const [labels, setLabels] = useState<LabelPosition[]>([])
  const [overviewStageHeight, setOverviewStageHeight] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [hovered, setHovered] = useState<CelestialBodyId | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const [paused, setPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [motionOverride, setMotionOverride] = useState(false)
  const motionDisabled = reducedMotion || motionOverride
  const [solarFlareNotice, setSolarFlareNotice] = useState<number | null>(null)
  const solarFlareCount = useRef(0)
  const solarFlareTimeout = useRef<number | null>(null)

  const dismissSolarFlareNotice = useCallback(() => {
    if (solarFlareTimeout.current !== null) window.clearTimeout(solarFlareTimeout.current)
    solarFlareTimeout.current = null
    setSolarFlareNotice(null)
  }, [])

  const onSolarFlare = useCallback(() => {
    if (solarFlareTimeout.current !== null) window.clearTimeout(solarFlareTimeout.current)
    solarFlareCount.current += 1
    setSolarFlareNotice(solarFlareCount.current)
    solarFlareTimeout.current = window.setTimeout(() => {
      solarFlareTimeout.current = null
      setSolarFlareNotice(null)
    }, 2800)
  }, [])

  useEffect(() => {
    canonicalizeLegacyRoute()
    lastRoute.current = window.location.href
    return () => { if (solarFlareTimeout.current !== null) window.clearTimeout(solarFlareTimeout.current) }
  }, [])

  const cancelOverviewFocus = useCallback(() => {
    if (overviewFocusFrame.current !== null) cancelAnimationFrame(overviewFocusFrame.current)
    overviewFocusFrame.current = null
  }, [])

  const completeReturn = useCallback(() => {
    if (!returningRef.current) return
    returningRef.current = false
    setReturning(false); setPage(null); setTarget(null); setProgress(0)
    overviewFocusFrame.current = requestAnimationFrame(() => {
      overviewFocusFrame.current = null
      document.getElementById('explore-heading')?.focus()
    })
  }, [])

  const arrive = useCallback((id: DestinationId) => {
    cancelOverviewFocus()
    returningRef.current = false
    setReturning(false)
    setPage(id); setTarget(null); setProgress(0)
    canonicalizeLegacyRoute()
    if (destinationFromHash() !== id) window.history.pushState({}, '', `#/${id}`)
    lastRoute.current = window.location.href
  }, [cancelOverviewFocus])

  useEffect(() => {
    if (!host.current) return
    let instance: SolarScene | null = null
    try {
      instance = new SolarScene(host.current, { onLabels: setLabels, onProgress: setProgress, onArrive: arrive, onReturn: completeReturn, onSelect: id => navigateRef.current(id), onSolarFlare, onUnavailable: () => setUnavailable(true) })
      scene.current = instance
      instance.setPreferences(motionDisabled, paused)
      if (initialRoute.current) instance.focusDestination(initialRoute.current)
      setReady(true)
    } catch (error) { console.warn('3D view unavailable; standard navigation is active.', error); setUnavailable(true); setReady(true) }
    return () => { cancelOverviewFocus(); instance?.dispose(); scene.current = null }
  }, [arrive, completeReturn, cancelOverviewFocus, onSolarFlare])

  useEffect(() => {
    scene.current?.setPreferences(motionDisabled, paused)
  }, [motionDisabled, paused, ready])

  useEffect(() => {
    if (!ready || page || target || returning || !host.current || !heroRef.current || !bottomPanelRef.current) return
    let frame: number | null = null
    let active = true
    const measure = () => {
      frame = null
      if (!host.current || !heroRef.current || !bottomPanelRef.current) return
      const sceneBounds = host.current.getBoundingClientRect()
      const heroBounds = heroRef.current.getBoundingClientRect()
      const panelBounds = bottomPanelRef.current.getBoundingClientRect()
      if (!sceneBounds.width || !sceneBounds.height || !heroBounds.height || !panelBounds.height) return
      const margin = Math.max(8, sceneBounds.width * 0.015)
      const labelHeights = Array.from(document.querySelectorAll<HTMLElement>('.planet-label'), label => label.getBoundingClientRect().height + 8)
      const layout: OverviewLayout = {
        top: heroBounds.bottom - sceneBounds.top + 16,
        heroRight: heroBounds.right - sceneBounds.left + 16,
        headerBottom: (headerRef.current?.getBoundingClientRect().bottom ?? 0) - sceneBounds.top + 16,
        bottom: panelBounds.top - sceneBounds.top - 20,
        left: margin,
        right: sceneBounds.width - margin,
        labelHeight: Math.max(sceneBounds.width <= 700 ? 50 : 64, ...labelHeights),
      }
      const previous = lastOverviewLayout.current
      if (previous && (Object.keys(layout) as (keyof OverviewLayout)[]).every(key => Math.abs(layout[key] - previous[key]) < 0.5)) return
      lastOverviewLayout.current = layout
      const requiredHeight = scene.current?.setOverviewLayout(layout)
      if (typeof requiredHeight === 'number' && Number.isFinite(requiredHeight) && requiredHeight > 0) {
        setOverviewStageHeight(previousHeight => previousHeight === null || Math.abs(requiredHeight - previousHeight) >= 1 ? requiredHeight : previousHeight)
      }
    }
    const scheduleMeasure = () => {
      if (!active) return
      if (frame !== null) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const observer = new ResizeObserver(scheduleMeasure)
    for (const element of [host.current, headerRef.current, heroRef.current, bottomPanelRef.current]) {
      if (element) observer.observe(element)
    }
    window.addEventListener('resize', scheduleMeasure)
    document.fonts.ready.then(scheduleMeasure)
    scheduleMeasure()
    return () => {
      active = false
      observer.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [ready, page, target, returning])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const beginReturn = useCallback((updateHistory: boolean) => {
    if (returningRef.current) return
    cancelOverviewFocus()
    dismissSolarFlareNotice()
    returningRef.current = true
    setReturning(true); setTarget(null); setProgress(0); setMenuOpen(false); setHovered(null)
    if (updateHistory && window.location.hash) window.history.pushState({}, '', window.location.pathname + window.location.search)
    lastRoute.current = window.location.href
    window.scrollTo(0, 0)
    const animated = !unavailable && scene.current?.returnToSystem()
    if (!animated) completeReturn()
  }, [unavailable, completeReturn, cancelOverviewFocus, dismissSolarFlareNotice])

  const returnToSystem = useCallback(() => beginReturn(true), [beginReturn])

  useEffect(() => {
    if (!unavailable) return
    if (returning) completeReturn()
    else if (target) arrive(target)
  }, [unavailable, returning, target, completeReturn, arrive])

  useEffect(() => {
    const syncRoute = () => {
      // A history traversal can emit both events for the same URL.
      if (lastRoute.current === window.location.href) return
      const id = destinationFromHash()
      canonicalizeLegacyRoute()
      lastRoute.current = window.location.href
      if (!id) { beginReturn(false); return }
      cancelOverviewFocus()
      dismissSolarFlareNotice()
      returningRef.current = false
      setReturning(false); setPage(id); setTarget(null); setProgress(0); setMenuOpen(false); setHovered(null)
      scene.current?.focusDestination(id)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', syncRoute)
    window.addEventListener('hashchange', syncRoute)
    return () => { window.removeEventListener('popstate', syncRoute); window.removeEventListener('hashchange', syncRoute) }
  }, [beginReturn, cancelOverviewFocus, dismissSolarFlareNotice])

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (menuOpen) { setMenuOpen(false); menuButtonRef.current?.focus() }
        else if (target || page) returnToSystem()
      }
    }
    const clickOutside = (event: PointerEvent) => { if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false) }
    document.addEventListener('keydown', keydown); document.addEventListener('pointerdown', clickOutside)
    return () => { document.removeEventListener('keydown', keydown); document.removeEventListener('pointerdown', clickOutside) }
  }, [page, target, menuOpen, returnToSystem])

  const navigate = (id: DestinationId) => {
    cancelOverviewFocus()
    dismissSolarFlareNotice()
    window.scrollTo({ top: 0, behavior: motionDisabled ? 'auto' : 'smooth' })
    returningRef.current = false
    setReturning(false)
    setMenuOpen(false); setHovered(null)
    if (unavailable || !scene.current) { arrive(id); return }
    setPage(null); setTarget(id); setProgress(0)
    scene.current.travelTo(id)
  }
  const skipFlight = () => { if (target) { scene.current?.focusDestination(target); arrive(target) } }
  useEffect(() => { navigateRef.current = navigate })

  return <div className={`app ${page ? 'is-page' : ''} ${target ? 'is-travelling' : ''} ${returning ? 'is-returning' : ''} ${unavailable ? 'no-webgl' : ''} ${motionDisabled ? 'reduced-motion' : ''}`} style={overviewStageHeight === null ? undefined : { '--scene-min-height': `${overviewStageHeight}px` } as React.CSSProperties}>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>Skip to content</a>
    <div ref={host} className="scene-layer" />
    <div className="space-vignette" aria-hidden="true" />
    <header ref={headerRef} className="site-header">
      <a className="brand" href="#" onClick={event => { event.preventDefault(); returnToSystem() }} aria-label="Aditya Pudaruth — return to solar system"><OrbitIcon /><span>ADITYA<br /><strong>PUDARUTH</strong></span></a>
      <div className="header-center"><span className="status-dot" /> A PERSONAL UNIVERSE</div>
      <div className="header-actions"><div className="menu-wrap" ref={menuRef}><button ref={menuButtonRef} className={`menu-toggle ${menuOpen ? 'active' : ''}`} aria-expanded={menuOpen} aria-controls="quick-navigation" onClick={() => setMenuOpen(!menuOpen)}>Quick navigation <span className="menu-glyph" aria-hidden="true">{menuOpen ? '−' : '+'}</span></button>
        {menuOpen && <nav id="quick-navigation" className="quick-menu" aria-label="Quick navigation"><button onClick={returnToSystem}><span className="menu-number">↖</span>The solar system</button>{destinations.map(item => <a key={item.id} href={`#/${item.id}`} onClick={event => { event.preventDefault(); navigate(item.id) }}><span className="menu-number">{item.number}</span>{item.label}<small>{item.planet}</small></a>)}</nav>}
      </div><a className="contact-button" href="#/contact" onClick={event => { event.preventDefault(); navigate('contact') }}>Let’s talk <Arrow diagonal /></a></div>
    </header>

    {!page && <main id="main-content" tabIndex={-1} className={`universe ${target ? 'departing' : ''}`} inert={returning} aria-hidden={returning}>
      <div ref={heroRef} className="hero-copy"><div className="eyebrow"><span className="tiny-cross" aria-hidden="true">+</span> SOFTWARE DEVELOPER & EXPLORER</div><h1 id="explore-heading" tabIndex={-1}>A personal<br /><em>universe.</em></h1></div>
      <div className={`system-caption ${solarFlareNotice !== null ? 'is-muted' : ''}`} aria-hidden="true"><span>THE SOLAR SYSTEM</span><span>01 — INTERACTIVE EXPLORATION</span><i /></div>
      {!unavailable && <div className="planet-labels" aria-label="Explore the solar system">{labels.map(label => {
        const item = celestialBodies.find(body => body.id === label.id)
        if (!item) return null
        const isSun = item.id === 'sun'
        return <button key={label.id} className={`planet-label ${isSun ? 'sun-label' : ''} ${hovered === item.id ? 'is-hovered' : ''}`} style={{ left: label.x, top: label.y, '--planet-color': item.color, visibility: label.visible ? 'visible' : 'hidden' } as React.CSSProperties} onClick={() => { if (item.id === 'sun') scene.current?.triggerSolarFlare(); else navigate(item.id) }} onMouseEnter={() => setHovered(item.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(item.id)} onBlur={() => setHovered(null)} disabled={!!target || returning} aria-label={isSun ? 'Trigger a solar flare' : `Travel to ${item.planet} — ${item.label}`}><span className="label-stem" /><span className="planet-section">{isSun ? 'Sun' : item.label}<span aria-hidden="true">{isSun ? '✦' : '↗'}</span></span><span className="planet-name">{isSun ? 'TAP TO IGNITE' : item.planet.toUpperCase()}</span></button>
      })}</div>}
      <div className={`flight-hint ${solarFlareNotice !== null ? 'is-muted' : ''}`}><span className="hint-line" /><span>Choose a destination to explore.</span></div>
      {unavailable && <div className="fallback-notice"><OrbitIcon /><p>The universe is still here.<small>The 3D view is unavailable on this device. Choose a destination below.</small></p></div>}
      {!ready && <div className="scene-loading"><span className="loading-orbit" />Preparing your universe…</div>}
    </main>}

    {target && <div className="flight-overlay" role="status"><div className="flight-heading"><span className="status-dot" />{progress < 0.25 ? 'LIFTING OFF' : progress < 0.65 ? 'EN ROUTE' : progress < 0.78 ? 'APPROACHING' : 'LANDING'}</div><h2>{destinations.find(item => item.id === target)?.planet}<span> / {destinations.find(item => item.id === target)?.label}</span></h2><div className="flight-progress"><span style={{ width: `${progress * 100}%` }} /></div><div className="flight-controls"><button onClick={returnToSystem}>Cancel flight</button><button onClick={skipFlight}>Skip animation <Arrow /></button></div></div>}

    {returning && <div className="return-overlay" role="status"><span className="return-orbit" aria-hidden="true" /><span>RETURNING TO THE SOLAR SYSTEM</span></div>}

    {solarFlareNotice !== null && !page && !target && !returning && !unavailable && <div key={solarFlareNotice} className="solar-flare-notice" role="status"><span aria-hidden="true">✦</span><p>Too hot to land.<small>Enjoy the light show.</small></p></div>}

    {page && <div className="page-shell" inert={returning} aria-hidden={returning}><SectionPage id={page} onReturn={returnToSystem} onNavigate={navigate} /></div>}

    {!page && <div ref={bottomPanelRef} className={`bottom-panel ${target || returning ? 'in-flight' : ''}`} inert={!!target || returning} aria-hidden={!!target || returning}>
      <div className="destination-heading"><span className="eyebrow">CHOOSE YOUR DESTINATION</span></div>
      <nav className="destination-nav" aria-label="Destinations">{destinations.map(item => <a key={item.id} className={hovered === item.id ? 'selected' : ''} href={`#/${item.id}`} onClick={event => { event.preventDefault(); if (!target && !returning) navigate(item.id) }} onMouseEnter={() => setHovered(item.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(item.id)} onBlur={() => setHovered(null)} aria-disabled={!!target || returning} tabIndex={target || returning ? -1 : 0} style={{ '--planet-color': item.color } as React.CSSProperties}><span className="destination-number">{item.number}</span><span className={`mini-planet mini-${item.id}`} aria-hidden="true" /><span className="destination-text"><strong>{item.label}</strong><small>{item.planet}</small></span><span className="destination-arrow" aria-hidden="true">↗</span></a>)}</nav>
      <footer className="system-footer"><span>DESIGNED FOR A LITTLE EXPLORATION.</span><div className="motion-controls"><button onClick={() => setPaused(!paused)} aria-pressed={paused}><PauseIcon paused={paused} />{paused ? 'Resume ambient motion' : 'Pause ambient motion'}</button><span aria-hidden="true">/</span><button onClick={() => setMotionOverride(!motionOverride)} aria-pressed={motionDisabled} disabled={reducedMotion}>{motionDisabled ? 'Reduced motion on' : 'Reduce motion'}</button></div><span className="footer-year">© 2026 AP<a className="texture-credits" href="./texture-credits.html" target="_blank" rel="noreferrer">Texture credits ↗</a></span></footer>
    </div>}
    <div className="sr-only" aria-live="polite">{returning ? 'Returning to the solar system' : page ? `${page} page` : target ? `Travelling to ${target}` : 'Solar system navigation'}</div>
  </div>
}
