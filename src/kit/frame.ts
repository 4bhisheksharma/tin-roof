/** True when the visitor has asked their device for less movement. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Calls `step` once per screen refresh until the returned function is called.
 * `dt` is seconds since the last frame, capped so nothing leaps after a pause.
 */
export function eachFrame(step: (dt: number, time: number) => void): () => void {
  let last = performance.now()
  let id = requestAnimationFrame(function tick(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05)
    last = now
    id = requestAnimationFrame(tick)
    step(dt, now / 1000)
  })
  return () => cancelAnimationFrame(id)
}

/** Keeps a canvas as sharp as the screen, up to `limit` device pixels per CSS pixel. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  onFit: (width: number, height: number, ratio: number) => void,
  limit = 2,
): () => void {
  let seen = ''
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas
    const ratio = Math.min(devicePixelRatio || 1, limit)
    const now = `${width} ${height} ${ratio}`
    if (now === seen || !width || !height) return
    seen = now
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    onFit(width, height, ratio)
  }
  const observer = new ResizeObserver(fit)
  observer.observe(canvas)
  addEventListener('resize', fit)
  fit()
  return () => {
    observer.disconnect()
    removeEventListener('resize', fit)
  }
}
