import type { CameraControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Group, Vector3 } from 'three'
import { continentRegions } from '../planet/layout'
import type { Appearance } from '../planet/types'
import { reducedMotion, useStage } from '../store'
import { PlanetModel, ringOuter } from './PlanetModel'

const HALF_FOV = Math.tan((20 * Math.PI) / 180)
const UP = new Vector3(0, 1, 0)

export function PlanetScene({ look }: { look: Appearance }) {
  const { sections, focus, cut, editing, inset } = useStage()
  const controls = useThree((s) => s.controls) as CameraControls | null
  const size = useThree((s) => s.size)
  const spinRef = useRef<Group>(null)
  const sun = useMemo(() => new Vector3(0.7, 0.35, 0.6).normalize(), [])
  const [cutYaw, setCutYaw] = useState(0)
  const arrived = useRef(false)

  const extent = look.radius * (look.ring && !cut ? ringOuter(look) * 0.86 : 1.12)
  const free = Math.max(120, Math.min(size.width - inset.left - inset.right, size.height - inset.bottom))
  // 편집 중에는 거리를 고정해야 크기 조절이 눈에 보인다.
  const distance = ((editing && !cut ? Math.max(2.5, extent) : extent) * size.height) / (HALF_FOV * 0.78 * free)

  const continentCount = sections.filter((s) => s.kind === 'continent').length
  const focusKey = focus ? `${focus.kind}${focus.index}` : ''

  useEffect(() => {
    if (!controls) return
    controls.minDistance = look.radius * 1.5
    controls.maxDistance = Math.max(30, distance * 2)
    const smooth = !reducedMotion()
    if (!arrived.current) {
      arrived.current = true
      void controls.setLookAt(distance * 1.4, distance * 0.9, distance * 3, 0, 0, 0, false)
    }
    const direction = controls.camera.position.clone().normalize()
    let reach = distance
    if (cut) {
      const yaw = Math.atan2(direction.x, direction.z)
      setCutYaw(yaw)
      direction.set(Math.sin(yaw), 0.3, Math.cos(yaw)).normalize()
    } else if (focus?.kind === 'continent' && spinRef.current) {
      const region = continentRegions(continentCount, look.seed)[focus.index]
      if (region) {
        spinRef.current.updateWorldMatrix(true, false)
        direction.copy(region.center).transformDirection(spinRef.current.matrixWorld)
        reach *= 0.78
      }
    } else {
      direction.y = Math.min(0.32, Math.max(0.12, direction.y))
      direction.normalize()
    }
    direction.multiplyScalar(reach)
    void controls.setLookAt(direction.x, direction.y, direction.z, 0, 0, 0, smooth)
  }, [controls, cut, focusKey, distance])

  // 어느 쪽에서 보든 낮과 밤의 경계가 보이도록 태양이 시선을 비스듬히 따라온다.
  const wanted = useMemo(() => new Vector3(), [])
  useFrame(({ camera }, delta) => {
    wanted.copy(camera.position).normalize().applyAxisAngle(UP, 0.85)
    wanted.y += 0.3
    sun.lerp(wanted.normalize(), 1 - Math.exp(-3 * Math.min(delta, 0.1))).normalize()
  })

  return <PlanetModel look={look} sections={sections} focus={focus} cut={cut} cutYaw={cutYaw} sun={sun} spinRef={spinRef} />
}
