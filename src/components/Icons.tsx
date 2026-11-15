export function Arrow({ diagonal = false, ...props }: { diagonal?: boolean; className?: string }) {
  return <svg {...props} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{diagonal ? <path d="M6 18 18 6M6 6h12v12" /> : <path d="M4 12h15m-6-6 6 6-6 6" />}</svg>
}
export function OrbitIcon() {
  return <svg width="37" height="37" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="7" fill="currentColor"/><ellipse cx="20" cy="20" rx="18" ry="7" transform="rotate(-35 20 20)" stroke="currentColor"/><circle cx="33" cy="9" r="2" fill="currentColor"/></svg>
}
export function PauseIcon({ paused }: { paused: boolean }) {
  return <svg width="14" height="14" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">{paused ? <path d="m6 3 9 6-9 6Z" /> : <><path d="M5 3h2v12H5zM11 3h2v12h-2z" /></>}</svg>
}
