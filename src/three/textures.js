/**
 * Procedural canvas textures — no downloads, generated once, disposed on unmount.
 */
import { CanvasTexture, SRGBColorSpace } from 'three'

/** Banana leaf: colour map with midrib + parallel veins. */
export function makeLeafTexture(w = 512, h = 512) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')

  // base gradient — leaf green with a lighter center
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#41602f')
  g.addColorStop(0.5, '#4d7038')
  g.addColorStop(1, '#3a5629')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // midrib
  ctx.strokeStyle = 'rgba(208,222,168,0.75)'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.moveTo(w / 2, 0)
  ctx.lineTo(w / 2, h)
  ctx.stroke()

  // parallel veins, denser near midrib
  for (let i = 1; i < 34; i++) {
    const frac = i / 34
    const spread = 0.16 + frac * 0.84 // veins fan outward toward edges
    ctx.strokeStyle = `rgba(214,228,176,${0.10 + (1 - frac) * 0.16})`
    ctx.lineWidth = 2
    // left side
    ctx.beginPath()
    ctx.moveTo(w / 2, h * frac)
    ctx.quadraticCurveTo(w * (0.5 - spread * 0.55), h * (frac + 0.05), w * (0.5 - spread), h * (frac + 0.12))
    ctx.stroke()
    // right side
    ctx.beginPath()
    ctx.moveTo(w / 2, h * frac)
    ctx.quadraticCurveTo(w * (0.5 + spread * 0.55), h * (frac + 0.05), w * (0.5 + spread), h * (frac + 0.12))
    ctx.stroke()
  }

  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Leaf silhouette alpha (white leaf on black). */
export function makeLeafAlpha(w = 256, h = 256) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.moveTo(w * 0.5, 0.02)
  ctx.bezierCurveTo(w * 0.82, h * 0.10, w * 0.96, h * 0.34, w * 0.94, h * 0.55)
  ctx.bezierCurveTo(w * 0.92, h * 0.80, w * 0.72, h * 0.94, w * 0.5, h * 0.98)
  ctx.bezierCurveTo(w * 0.28, h * 0.94, w * 0.08, h * 0.80, w * 0.06, h * 0.55)
  ctx.bezierCurveTo(w * 0.04, h * 0.34, w * 0.18, h * 0.10, w * 0.5, 0.02)
  ctx.fill()
  const tex = new CanvasTexture(c)
  return tex
}
