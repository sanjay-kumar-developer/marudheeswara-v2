import { Component, Suspense, useEffect, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { SceneContent } from './Offering'

/* Render only a brief settling window after a pointer or selection change.
   No perpetual animation loop, post-processing, or global pointer listener. */
function DemandLoop({ active, katoriTarget, wakeRef, onFallback }) {
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    let timer = 0
    let until = 0
    const stop = () => { clearTimeout(timer); timer = 0 }
    const tick = () => {
      timer = 0
      if (!active) return
      invalidate()
      if (performance.now() < until) timer = setTimeout(tick, 1000 / 30)
    }
    const wake = (duration = 550) => {
      if (!active) return
      until = Math.max(until, performance.now() + duration)
      if (!timer) tick()
    }
    wakeRef.current = wake
    // Also catch device/context failures after the canvas has mounted.
    const lost = (event) => { event.preventDefault(); stop(); onFallback?.() }
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => {
      stop()
      wakeRef.current = null
      gl.domElement.removeEventListener('webglcontextlost', lost)
    }
  }, [active, gl, invalidate, wakeRef, onFallback])

  useEffect(() => {
    if (active) wakeRef.current?.(850)
  }, [active, katoriTarget, wakeRef])
  return null
}

class StageBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFallback?.() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function ThaliStage({ tier = 'medium', katoriTarget = 0, active = true, onAutoFallback }) {
  const wakeRef = useRef(null)
  const pointer = useRef({ x: 0, y: 0 })
  const onMove = (e) => {
    if (!active || e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    pointer.current.x = (e.clientX - rect.left) / rect.width * 2 - 1
    pointer.current.y = (e.clientY - rect.top) / rect.height * 2 - 1
    wakeRef.current?.()
  }
  const onLeave = () => {
    pointer.current.x = 0
    pointer.current.y = 0
    wakeRef.current?.()
  }

  useEffect(() => {
    if (!active) { pointer.current.x = 0; pointer.current.y = 0 }
  }, [active])

  return (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,#3b2a17_0%,#21160d_52%,#120d09_100%)]" aria-hidden="true" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="pointer-events-none absolute inset-x-[12%] bottom-[21%] h-[13%] rounded-[50%] bg-black/45 blur-md" />
      <StageBoundary onFallback={onAutoFallback}>
        <Canvas
          frameloop="demand"
          dpr={tier === 'high' ? [1, 1.25] : 1}
          camera={{ position: [0, 4.25, 5.7], fov: 34 }}
          gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'default' }}
          onCreated={({ gl, camera }) => { gl.setClearColor(0x000000, 0); camera.lookAt(0, -0.2, 0) }}
          style={{ pointerEvents: 'none' }}
        >
          <DemandLoop active={active} katoriTarget={katoriTarget} wakeRef={wakeRef} onFallback={onAutoFallback} />
          <Suspense fallback={null}>
            <SceneContent tier={tier} katoriTarget={katoriTarget} pointer={pointer} />
          </Suspense>
        </Canvas>
      </StageBoundary>
    </div>
  )
}
