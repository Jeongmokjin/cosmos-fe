import { CameraControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { PerspectiveCamera } from 'three'
import { prepareBake } from '../planet/bake'
import { useStage } from '../store'
import { GalaxyScene } from './GalaxyScene'
import { PlanetScene } from './PlanetScene'
import { Sky } from './Stars'

/** 패널이 가린 만큼 화면 중심을 옮긴다. 카메라가 도는 축은 행성 중심 그대로다. */
function InsetView() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const shift = useRef({ x: 0, y: 0 })
  useFrame((_, delta) => {
    const { inset } = useStage.getState()
    const k = 1 - Math.exp(-6 * Math.min(delta, 0.1))
    shift.current.x += ((inset.right - inset.left) / 2 - shift.current.x) * k
    shift.current.y += (inset.bottom / 2 - shift.current.y) * k
    camera.setViewOffset(size.width, size.height, shift.current.x, shift.current.y, size.width, size.height)
  })
  return null
}

function PlanetWhenReady() {
  const gl = useThree((s) => s.gl)
  const look = useStage((s) => s.look)
  const mode = useStage((s) => s.mode)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    void prepareBake(gl).then(() => alive && setReady(true))
    return () => { alive = false }
  }, [gl])
  return ready && look && mode === 'planet' ? <PlanetScene look={look} /> : null
}

export default function Universe({ onOpen }: { onOpen: (name: string) => void }) {
  const mode = useStage((s) => s.mode)
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 40, near: 0.05, far: 2000, position: [0, 20, 60] }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { if (import.meta.env.DEV) Object.assign(window, { cosmosRenderer: gl }) }}>
      <color attach="background" args={['#05070d']} />
      <Sky />
      <CameraControls makeDefault smoothTime={0.55} draggingSmoothTime={0.12} maxPolarAngle={Math.PI * 0.94} minPolarAngle={0.1} />
      {mode === 'galaxy' && <GalaxyScene onOpen={onOpen} />}
      <PlanetWhenReady />
      <InsetView />
    </Canvas>
  )
}
