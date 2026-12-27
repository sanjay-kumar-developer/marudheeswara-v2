import { useMemo } from 'react'
import { usePrefersReducedMotion } from './useMedia'

/**
 * Adaptive quality tiers for the 3D scene.
 *   high   — optional DPR up to 1.25 and antialiasing
 *   medium — default desktop DPR 1, event-driven rendering
 *   low    — no WebGL at all: Section 4's stage shows the designed static
 *             thali image instead
 *
 * Force a tier for testing with ?q=high|medium|low
 */
function webglAvailable() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (!gl) return false
    // Software rasterizers (SwiftShader / llvmpipe) technically support WebGL
    // but at unusable speeds — treat them as unavailable.
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    let software = false
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase()
      software = renderer.includes('swiftshader') || renderer.includes('llvmpipe') || renderer.includes('software')
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !software
  } catch {
    return false
  }
}

export function detectTier() {
  if (typeof window === 'undefined') return 'low'
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('q')
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'low'
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return 'low'
  if (navigator.deviceMemory && navigator.deviceMemory <= 4) return 'low'
  if (navigator.connection && navigator.connection.saveData) return 'low'

  if (window.matchMedia('(pointer: coarse)').matches) return 'low'
  if (!webglAvailable()) return 'low'
  return 'medium'
}

export function useQuality(active = true) {
  const reduced = usePrefersReducedMotion()
  // Do not probe WebGL on initial page load; the stage enables this near view.
  const initial = useMemo(() => active ? detectTier() : 'low', [active])

  // Reduced motion always wins, even over ?q=high (motion-sensitive visitors
  // should never be forced into an animated scene).
  const tier = reduced ? 'low' : initial

  return { tier, forced: new URLSearchParams(window.location.search).get('q'), reduced }
}
