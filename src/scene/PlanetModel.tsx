import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CircleGeometry, Color, CustomBlending, DoubleSide, type Group, MathUtils, Matrix4, OneFactor, OneMinusSrcAlphaFactor, type PerspectiveCamera, RingGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from 'three'
import { bakeTerrain, createTerrainTarget, regionUniform } from '../planet/bake'
import { CORE_RADIUS, CRUST_RADIUS, continentRegions, regionAt, stratumAt, stratumMiddle } from '../planet/layout'
import { stratumColors } from '../planet/strataColor'
import { airFragment, cloudFragment, planetVertex, ringFragment, strataFragment, surfaceFragment } from '../planet/shaders'
import { EARTH } from '../planet/templates'
import type { Appearance, Section } from '../planet/types'
import { placeLabel } from './labels'
import { type Focus, isCompact, pick } from '../store'
import { createFarPlanets, disposeMesh } from './farPlanets'

const SHELL = 1.13
const CUT_HALF = 1.02
const TILT = 0.32
const RING_INNER = 1.35
export const ringOuter = (look: Appearance) => 1.55 + look.ringSize * 0.95

const sphere = new SphereGeometry(1, 128, 64)
const halfDisc = new CircleGeometry(0.999, 96, -Math.PI / 2, Math.PI)
const MOON: Appearance = { ...EARTH.appearance, lowColor: '#6d6963', midColor: '#928d85', highColor: '#b8b3aa', seaLevel: 0, ice: 0, atmosphere: 0 }

const point = new Vector3()
const eye = new Vector3()

type Props = {
  look: Appearance
  sections: Section[]
  focus: Focus
  cut: boolean
  cutYaw: number
  sun: Vector3
  spinRef: React.RefObject<Group | null>
}

const COLORS = {
  uLow: 'lowColor', uMid: 'midColor', uHigh: 'highColor', uSea: 'seaColor',
  uAir: 'atmosphereColor', uCloudColor: 'cloudColor', uRingColor: 'ringColor',
} as const
const NUMBERS = {
  uSeaLevel: 'seaLevel', uRelief: 'relief', uIce: 'ice', uCraters: 'craters',
  uAirDensity: 'atmosphere', uClouds: 'clouds', uRadius: 'radius',
} as const

export function PlanetModel({ look, sections, focus, cut, cutYaw, sun, spinRef }: Props) {
  const gl = useThree((s) => s.gl)
  const cloudRef = useRef<Group>(null)
  const faces = useRef<Group>(null)
  const open = useRef(0)
  const continents = sections.filter((s) => s.kind === 'continent')
  const strata = sections.filter((s) => s.kind === 'stratum')
  const gas = look.kind === 'gas'

  const regions = useMemo(() => continentRegions(continents.length, look.seed), [continents.length, look.seed])

  // 모든 재질이 유니폼 객체 하나를 공유하므로 값은 한 곳에서만 바꾼다.
  const { u, materials } = useMemo(() => {
    const u: Record<string, { value: any }> = {
      uOne: { value: 1 }, uMap: { value: null }, uTexel: { value: 0.003 }, uGas: { value: false }, uSun: { value: sun },
      uAccent: { value: new Color('#ffe9c4') }, uRingNormal: { value: new Vector3(0, 1, 0) }, uRingOn: { value: 0 },
      uRing: { value: new Vector2(RING_INNER, 2) }, uCloudSpin: { value: 0 }, uShell: { value: SHELL }, uFade: { value: 1 },
      uCount: { value: 0 }, uFocus: { value: -1 }, uFocusAmount: { value: 0 }, uRegions: { value: regionUniform([]) },
      uCutYaw: { value: 0 }, uCutHalf: { value: 0 },
    }
    for (const key in COLORS) u[key] = { value: new Color() }
    for (const key in NUMBERS) u[key] = { value: 0 }
    const make = (fragmentShader: string, extra = {}) => new ShaderMaterial({ vertexShader: planetVertex, fragmentShader, uniforms: u, ...extra })
    return {
      u,
      materials: {
        surface: make(surfaceFragment),
        cloud: make(cloudFragment, { transparent: true, depthWrite: false }),
        air: make(airFragment, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }),
        ring: make(ringFragment, { transparent: true, depthWrite: false, side: DoubleSide }),
      },
    }
  }, [sun])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])

  const strataMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: planetVertex, fragmentShader: strataFragment, side: DoubleSide,
        uniforms: {
          uColors: { value: Array.from({ length: 8 }, () => new Color()) }, uCrust: { value: new Color() }, uCount: { value: 0 },
          uOne: { value: 1 }, uFocus: { value: -1 }, uCore: { value: CORE_RADIUS }, uTop: { value: CRUST_RADIUS }, uTime: { value: 0 },
        },
      }),
    [],
  )
  useEffect(() => () => strataMaterial.dispose(), [strataMaterial])

  // 지형은 씨앗·종류·항목 수가 바뀔 때만 다시 굽는다. 색이나 해수면은 유니폼만 바꾼다.
  const size = useMemo(() => (isCompact() ? 512 : 1024), [])
  const target = useMemo(() => createTerrainTarget(size), [size])
  useEffect(() => () => target.dispose(), [target])
  useLayoutEffect(() => {
    bakeTerrain(gl, target, look.seed, gas, regions)
    u.uMap.value = target.texture
    u.uTexel.value = 2.2 / size
    u.uRegions.value = regionUniform(regions)
    u.uCount.value = regions.length
  }, [gl, target, size, look.seed, gas, regions, u])

  useLayoutEffect(() => {
    for (const [key, field] of Object.entries(COLORS)) u[key].value.set(look[field])
    for (const [key, field] of Object.entries(NUMBERS)) u[key].value = look[field]
    u.uGas.value = gas
    u.uRingOn.value = look.ring ? 1 : 0
    u.uRing.value.set(RING_INNER, ringOuter(look))
    const colors = stratumColors(look, strata.length)
    strataMaterial.uniforms.uColors.value = Array.from({ length: 8 }, (_, i) => new Color(colors[i] ?? '#000'))
    strataMaterial.uniforms.uCount.value = strata.length
    strataMaterial.uniforms.uCrust.value.set(look.midColor)
  }, [look, gas, strata.length, u, strataMaterial])

  const ring = useMemo(() => new RingGeometry(RING_INNER, ringOuter(look), 160, 1), [look.ringSize])
  useEffect(() => () => ring.dispose(), [ring])

  const moons = useMemo(() => {
    const mesh = createFarPlanets(Array.from({ length: look.moons }, (_, i) => ({ ...MOON, seed: look.seed + i * 13 })), false, sun, 24)
    mesh.frustumCulled = false
    return mesh
  }, [look.moons, look.seed, sun])
  useEffect(() => () => disposeMesh(moons), [moons])

  const matrix = useMemo(() => new Matrix4(), [])
  useFrame(({ clock, camera, size: view }, delta) => {
    const dt = Math.min(delta, 0.1)
    const spin = spinRef.current
    if (spin && !focus && !cut) spin.rotation.y += dt * 0.045
    if (cloudRef.current) cloudRef.current.rotation.y += dt * 0.012
    u.uCloudSpin.value = cloudRef.current?.rotation.y ?? 0
    if (spin?.parent) u.uRingNormal.value.set(0, 1, 0).transformDirection(spin.parent.matrixWorld)

    open.current = MathUtils.damp(open.current, cut ? 1 : 0, 3.2, dt)
    if (!cut && open.current < 0.015) open.current = 0
    u.uCutYaw.value = cutYaw
    u.uCutHalf.value = open.current * CUT_HALF
    u.uFade.value = 1 - open.current * 0.75
    u.uFocus.value = focus?.kind === 'continent' ? focus.index : -1
    u.uFocusAmount.value = 0.75 + 0.25 * Math.sin(clock.elapsedTime * 2.4)
    strataMaterial.uniforms.uFocus.value = focus?.kind === 'stratum' ? focus.index : -1
    strataMaterial.uniforms.uTime.value = clock.elapsedTime
    if (faces.current) {
      faces.current.visible = open.current > 0
      faces.current.children.forEach((face, i) => {
        face.rotation.y = cutYaw + (i ? -1 : 1) * open.current * CUT_HALF - Math.PI / 2
      })
    }
    for (let i = 0; i < look.moons; i++) {
      const distance = look.radius * ((look.ring ? ringOuter(look) : 1.3) + 0.35 + i * 0.32)
      const a = clock.elapsedTime * (0.16 / (1 + i * 0.5)) + i * 2.4
      matrix.makeScale(0.1 - i * 0.012, 0.1 - i * 0.012, 0.1 - i * 0.012)
      matrix.setPosition(Math.cos(a) * distance, Math.sin(a + i) * distance * 0.16, Math.sin(a) * distance)
      moons.setMatrixAt(i, matrix)
    }
    moons.instanceMatrix.needsUpdate = true

    eye.copy(camera.position).normalize()
    if (cut) {
      strata.forEach((_, i) => {
        const angle = strata.length === 1 ? 0.3 : 0.95 - (i / (strata.length - 1)) * 1.5
        const r = stratumMiddle(i, strata.length)
        const face = faces.current!.children[0]
        face.updateWorldMatrix(true, false)
        placeLabel(`stratum${i}`, face.localToWorld(point.set(Math.cos(angle) * r, Math.sin(angle) * r, 0)), camera as PerspectiveCamera, view, open.current)
      })
    } else if (spin) {
      spin.updateWorldMatrix(true, false)
      regions.forEach((region, i) => {
        spin.localToWorld(point.copy(region.center).multiplyScalar(1.02))
        // 행성 뒤로 돌아간 이름표는 숨긴다.
        const facing = MathUtils.smoothstep(point.dot(eye) / point.length(), 0.2, 0.42)
        placeLabel(`continent${i}`, point, camera as PerspectiveCamera, view, facing)
      })
    }
  })

  const pickContinent = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6 || !spinRef.current) return
    const index = regionAt(spinRef.current.worldToLocal(event.point.clone()).normalize(), regions)
    if (index !== null) pick('continent', index)
  }
  const pickStratum = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6) return
    event.stopPropagation()
    const index = stratumAt(event.point.length() / look.radius, strata.length)
    if (index !== null) pick('stratum', index)
  }

  return (
    <>
      <group rotation={[TILT, 0, TILT * 0.6]} scale={look.radius}>
        <group ref={spinRef}>
          {/* 단면을 열면 잘려 나간 표면이 클릭을 가로채지 않도록 핸들러를 뗀다. */}
          <mesh geometry={sphere} material={materials.surface} onClick={cut || !continents.length ? undefined : pickContinent} />
          <group ref={cloudRef} scale={1.012} visible={!gas && look.clouds > 0.01}>
            <mesh geometry={sphere} material={materials.cloud} renderOrder={1} />
          </group>
        </group>
        {look.ring && <mesh geometry={ring} material={materials.ring} rotation-x={-Math.PI / 2} renderOrder={3} />}
      </group>
      <mesh geometry={sphere} material={materials.air} scale={look.radius * SHELL} renderOrder={2} visible={look.atmosphere > 0.01} />
      <group ref={faces} scale={look.radius} visible={false}>
        {[0, 1].map((side) => (
          <mesh key={side} geometry={halfDisc} material={strataMaterial} onClick={cut ? pickStratum : undefined} />
        ))}
      </group>
      <primitive object={moons} />
    </>
  )
}
