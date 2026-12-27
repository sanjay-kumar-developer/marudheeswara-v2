import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, MeshStandardMaterial, PlaneGeometry, Vector2 } from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { makeLeafTexture, makeLeafAlpha } from './textures'

/* local frame-rate-independent damping (replaces the one maath helper we
   used, so the maath dependency could be dropped — v6 A4 bundle diet) */
function damp(obj, key, target, lambda, dt) {
  const n = Math.exp(-lambda * dt)
  obj[key] += (target - obj[key]) * (1 - n)
}

function platePoints() {
  // footed brass thali with raised rim (x = radius, y = height)
  return [
    [0.0, 0.055],
    [0.55, 0.06],
    [0.95, 0.075],
    [1.18, 0.1],
    [1.3, 0.16],
    [1.42, 0.3],
    [1.44, 0.36],
    [1.4, 0.33],
    [1.26, 0.22],
    [1.12, 0.16],
    [0.9, 0.135],
    [0.5, 0.125],
    [0.0, 0.12],
  ].map(([x, y]) => new Vector2(x, y))
}

function katoriPoints() {
  return [
    [0.0, 0.0],
    [0.14, 0.008],
    [0.2, 0.03],
    [0.27, 0.09],
    [0.3, 0.17],
    [0.31, 0.22],
    [0.315, 0.245],
    [0.295, 0.22],
    [0.285, 0.2],
  ].map(([x, y]) => new Vector2(x, y))
}

const KATORI_CONTENT = ['#b4552d', '#d99a2b', '#f3ead8', '#7a8f4d', '#c07a35', '#e8dcc2']
const KATORI_COUNT = 6
const RING_R = 0.86

/* Still, softly lit brass thali. Bowls settle only after selection changes. */
function Offering({ tier, katoriTarget, pointer }) {
  const group = useRef(null)
  const tilt = useRef({ x: 0, y: 0 })
  const katoriRefs = useRef([])
  const katoriAnim = useRef(
    Array.from({ length: KATORI_COUNT }, () => ({ y: 0.14, s: 0, entered: false })),
  )

  const textures = useMemo(() => {
    const leaf = makeLeafTexture()
    const alpha = makeLeafAlpha()
    return { leaf, alpha }
  }, [])

  useEffect(() => {
    return () => {
      textures.leaf.dispose()
      textures.alpha.dispose()
    }
  }, [textures])

  /* leaf geometry with midrib fold + curled edges */
  const leafGeo = useMemo(() => {
    const geo = new PlaneGeometry(4.4, 2.9, 26, 18)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const fold = -Math.abs(y) * 0.16
      const edge = Math.pow(Math.abs(y) / 1.45, 3) * 0.34
      const tip = Math.pow(Math.abs(x) / 2.2, 2) * 0.12
      pos.setZ(i, fold + edge + tip)
    }
    geo.computeVertexNormals()
    return geo
  }, [])

  const leafMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textures.leaf,
        alphaMap: textures.alpha,
        transparent: true,
        roughness: 0.62,
        metalness: 0.04,
        side: DoubleSide,
        depthWrite: false,
      }),
    [textures],
  )

  useEffect(() => {
    return () => {
      leafGeo.dispose()
      leafMaterial.dispose()
    }
  }, [leafGeo, leafMaterial])

  useFrame((_state, delta) => {
    const g = group.current
    if (!g) return
    // A long idle must not cause a jump in the first resumed frame.
    const dt = Math.min(0.06, Math.max(0.016, delta))
    damp(tilt.current, 'x', pointer.current.y, 10, dt)
    damp(tilt.current, 'y', pointer.current.x, 10, dt)
    g.rotation.set(tilt.current.x * 0.12, -0.18 + tilt.current.y * 0.16, tilt.current.y * 0.10)

    katoriRefs.current.forEach((k, i) => {
      if (!k) return
      const a = (i / KATORI_COUNT) * Math.PI * 2
      const st = katoriAnim.current[i]
      const active = i < katoriTarget
      if (active && !st.entered) {
        st.entered = true
        st.y = 0.52
        st.s = 0.65
      }
      if (!active) st.entered = false
      damp(st, 'y', 0.14, 12, dt)
      damp(st, 's', active ? 1 : 0, 12, dt)
      // Settle exactly in the finite animation window and skip hidden meshes.
      if (Math.abs(st.s - (active ? 1 : 0)) < 0.005) st.s = active ? 1 : 0
      if (Math.abs(st.y - 0.14) < 0.003) st.y = 0.14
      k.visible = st.s > 0.005
      k.position.set(Math.cos(a) * RING_R, st.y, Math.sin(a) * RING_R)
      k.scale.setScalar(st.s)
    })
  })

  return (
    <group ref={group} position={[0, -0.38, 0]} scale={1.05} rotation={[0, -0.18, 0]}>
      {/* banana leaf underneath */}
      <mesh geometry={leafGeo} material={leafMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} renderOrder={-1} />

      {/* brass thali */}
      <mesh position={[0, 0, 0]}>
        <latheGeometry args={[platePoints(), tier === 'high' ? 64 : 48]} />
        <meshPhysicalMaterial
          color="#c9933f"
          metalness={0.72}
          roughness={0.34}
          clearcoat={0.15}
          clearcoatRoughness={0.3}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* engraved concentric rings */}
      {[0.62, 1.02, 1.32].map((r, i) => (
        <mesh key={r} position={[0, 0.135 + i * 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.006, 6, 48]} />
          <meshStandardMaterial color="#8a6427" metalness={1} roughness={0.34} />
        </mesh>
      ))}

      {/* katoris with contents — they drop in as dishes join the table */}
      {Array.from({ length: KATORI_COUNT }).map((_, i) => {
        const a = (i / KATORI_COUNT) * Math.PI * 2
        return (
          <group
            key={i}
            ref={(el) => {
              katoriRefs.current[i] = el
            }}
            position={[Math.cos(a) * RING_R, 0.14, Math.sin(a) * RING_R]}
            scale={[0, 0, 0]}
          >
            <mesh>
              <latheGeometry args={[katoriPoints(), 32]} />
              <meshPhysicalMaterial
                color="#c9933f"
                metalness={0.68}
                roughness={0.33}
                clearcoat={0}
                envMapIntensity={1.1}
              />
            </mesh>
            <mesh position={[0, 0.185, 0]}>
              <cylinderGeometry args={[0.235, 0.235, 0.02, 20]} />
              <meshStandardMaterial color={KATORI_CONTENT[i % KATORI_CONTENT.length]} roughness={0.5} metalness={0.02} />
            </mesh>
          </group>
        )
      })}

    </group>
  )
}

function SceneContent({ tier, katoriTarget, pointer }) {
  return (
    <>
      <ambientLight intensity={0.9} color="#ffd9a0" />
      <pointLight position={[2.5, 3.6, 2.2]} intensity={23} color="#ffcf97" distance={16} decay={2} />
      <directionalLight position={[-4, 3, -3.5]} intensity={1.3} color="#c7d8ed" />
      <Offering tier={tier} katoriTarget={katoriTarget} pointer={pointer} />

      {/* Small, one-frame environment for believable brass reflections. */}
      <Environment resolution={32} frames={1}>
        <Lightformer intensity={2.4} color="#ffcf8f" position={[0, 4, 2]} scale={[7, 3, 1]} />
        <Lightformer intensity={1.1} color="#b8d0e8" position={[-5, 2, -3]} scale={[3, 5, 1]} />
        <Lightformer intensity={0.8} color="#e3a21a" position={[5, 1.5, -2]} rotation-y={Math.PI / 2} scale={[3, 2, 1]} />
      </Environment>
    </>
  )
}

export { SceneContent }
