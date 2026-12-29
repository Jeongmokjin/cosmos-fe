import type { CameraControls } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, type PerspectiveCamera, Quaternion, RingGeometry, Vector3 } from 'three'
import { galaxyPosition } from '../planet/layout'
import type { PlanetSummary } from '../planet/types'
import { isCompact, reducedMotion, setStage, useStage } from '../store'
import { createFarPlanets, disposeMesh } from './farPlanets'
import { placeLabel } from './labels'
import { CoreGlow, SpiralArms } from './Stars'

const LABELS = 14
const KEYS: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1], ArrowUp: [0, 0, 1], KeyS: [0, 0, -1], ArrowDown: [0, 0, -1],
  KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0],
  KeyE: [0, 1, 0], KeyQ: [0, -1, 0],
}

export function GalaxyScene({ onOpen }: { onOpen: (name: string) => void }) {
  const planets = useStage((s) => s.planets)
  const controls = useThree((s) => s.controls) as CameraControls | null
  const domElement = useThree((s) => s.gl.domElement)
  const hovered = useStage((s) => s.hovered)
  const flyTo = useStage((s) => s.flyTo)
  const leaving = useRef(false)
  const pressed = useRef(new Set<string>())

  // DB 번호는 건너뛸 수 있어서, 번호순으로 받은 목록의 순서로 자리를 정한다.
  const places = useMemo(() => planets.map((_, i) => galaxyPosition(i + 1)), [planets])
  const sizeOf = (planet: PlanetSummary) => 0.75 + planet.appearance.radius * 0.65

  const meshes = useMemo(() => {
    if (!planets.length) return null
    const bodies = createFarPlanets(planets.map((p) => p.appearance), true)
    const ringed = planets.map((p, i) => [p, places[i]] as const).filter(([p]) => p.appearance.ring)
    const rings = new InstancedMesh(new RingGeometry(1.35, 2.1, 64), new MeshBasicMaterial({ side: DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }), Math.max(1, ringed.length))
    rings.count = ringed.length
    const matrix = new Matrix4(), scale = new Vector3()
    const tilt = new Quaternion().setFromEuler(new Euler(0.32, 0, 0.19))
    const flat = tilt.clone().multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)))
    planets.forEach((p, i) => bodies.setMatrixAt(i, matrix.compose(places[i], tilt, scale.setScalar(sizeOf(p)))))
    ringed.forEach(([p, at], i) => {
      rings.setMatrixAt(i, matrix.compose(at, flat, scale.setScalar(sizeOf(p))))
      rings.setColorAt(i, new Color(p.appearance.ringColor))
    })
    bodies.computeBoundingSphere()
    rings.computeBoundingSphere()
    return { bodies, rings }
  }, [planets, places])
  useEffect(() => () => {
    if (meshes) { disposeMesh(meshes.bodies); disposeMesh(meshes.rings) }
  }, [meshes])

  const spread = Math.max(0, ...places.map((p) => Math.hypot(p.x, p.z)))
  useEffect(() => {
    if (!controls) return
    controls.minDistance = 5
    controls.maxDistance = 280
    const d = Math.min(110, Math.max(46, spread * 1.9)) * (isCompact() ? 1.8 : 1)
    void controls.setLookAt(d * 0.2, d * 0.95, d * 1.9, 0, 0, 0, false)
    void controls.setLookAt(d * 0.1, d * 0.42, d, 0, 0, 0, !reducedMotion())
  }, [controls, spread])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [role=listbox]')) return
      pressed.current.add(e.code)
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => pressed.current.delete(e.code)
    const clear = () => pressed.current.clear()
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', clear)
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
      removeEventListener('blur', clear)
    }
  }, [])

  useEffect(() => {
    domElement.style.cursor = hovered === null ? 'grab' : 'pointer'
    return () => { domElement.style.cursor = '' }
  }, [domElement, hovered])

  const sinceLabels = useRef(1)
  const target = useMemo(() => new Vector3(), [])
  const label = useMemo(() => new Vector3(), [])
  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.1)
    if (controls && pressed.current.size && !leaving.current) {
      const speed = dt * Math.max(8, controls.distance * 0.7)
      for (const code of pressed.current) {
        const [x, y, z] = KEYS[code]
        if (x) void controls.truck(x * speed, 0, true)
        if (y) void controls.elevate(y * speed, true)
        if (z) void controls.forward(z * speed, true)
      }
    }
    const stage = useStage.getState()
    planets.forEach((p, i) => {
      if (!stage.nearby.includes(p.id)) return
      label.copy(places[i])
      label.y -= sizeOf(p) + 0.7
      placeLabel(`p${p.id}`, label, camera as PerspectiveCamera, size)
    })
    sinceLabels.current += dt
    if (sinceLabels.current < 0.3 || !controls) return
    sinceLabels.current = 0
    controls.getTarget(target)
    // 바라보는 지점과 카메라에 가까운 행성부터 이름을 보여 준다.
    const next = places
      .map((p, i) => [p.distanceTo(target) + p.distanceTo(camera.position) * 0.6, i])
      .sort((a, b) => a[0] - b[0])
      .slice(0, isCompact() ? 7 : LABELS)
      .map(([, i]) => planets[i].id)
    if (stage.hovered !== null && !next.includes(stage.hovered)) next.push(stage.hovered)
    next.sort((a, b) => a - b)
    if (stage.nearby.join() !== next.join()) setStage({ nearby: next })
  })

  useEffect(() => {
    const index = planets.findIndex((p) => p.id === flyTo)
    if (index < 0 || leaving.current) return
    leaving.current = true
    const { name } = planets[index]
    if (!controls || reducedMotion()) return onOpen(name)
    const at = places[index]
    const from = controls.camera.position.clone().sub(at).normalize().multiplyScalar(6).add(at)
    controls.minDistance = 0.1
    void controls.setLookAt(from.x, from.y, from.z, at.x, at.y, at.z, true)
    // 도착 전에 다른 화면으로 옮기면 예약한 이동을 취소한다.
    const timer = setTimeout(() => onOpen(name), 850)
    return () => { clearTimeout(timer); leaving.current = false }
  }, [flyTo])

  return (
    <>
      <CoreGlow />
      <SpiralArms count={isCompact() ? 12000 : 30000} />
      {meshes && (
        <>
          <primitive
            object={meshes.bodies}
            onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 6 && e.instanceId !== undefined) { e.stopPropagation(); setStage({ flyTo: planets[e.instanceId].id }) } }}
            onPointerMove={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setStage({ hovered: e.instanceId === undefined ? null : planets[e.instanceId].id }) }}
            onPointerOut={() => setStage({ hovered: null })}
          />
          <primitive object={meshes.rings} />
        </>
      )}
    </>
  )
}
