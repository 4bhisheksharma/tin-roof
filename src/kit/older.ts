/** Safari before 16 and Firefox before 112 can't draw rounded boxes by themselves. */
if (!('roundRect' in CanvasRenderingContext2D.prototype)) {
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'roundRect', {
    value(this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: number | number[] = 0) {
      const list = typeof radii === 'number' ? [radii] : radii
      const [a = 0, b = a, c = a, d = b] = list
      const most = Math.min(Math.abs(w), Math.abs(h)) / 2
      const fit = (r: number) => (list.length > 1 ? Math.min(r, most * 2) : Math.min(r, most))
      this.moveTo(x + fit(a), y)
      this.arcTo(x + w, y, x + w, y + h, fit(b))
      this.arcTo(x + w, y + h, x, y + h, fit(c))
      this.arcTo(x, y + h, x, y, fit(d))
      this.arcTo(x, y, x + w, y, fit(a))
      this.closePath()
    },
  })
}

export {}
