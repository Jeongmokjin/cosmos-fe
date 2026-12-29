import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, ShaderMaterial } from 'three'

const vertex = /* glsl */ `
attribute float aSize; attribute vec3 color; varying vec3 vColor;
uniform float uScale;
void main() {
  vColor = color;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(aSize * uScale / -view.z, 1.0, 26.0);
}`
const fragment = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vColor, exp(-r * r * 4.0) * smoothstep(1.0, 0.7, r));
  #include <colorspace_fragment>
}`

function randomizer(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TINTS = ['#ffffff', '#cfe0ff', '#fff1da', '#ffd2ac']

function points(count: number, place: (rand: () => number) => { at: number[]; size: number; tint?: string; dim: number }) {
  const rand = randomizer(count)
  const position: number[] = [], color: number[] = [], size: number[] = []
  const c = new Color()
  for (let i = 0; i < count; i++) {
    const star = place(rand)
    position.push(...star.at)
    size.push(star.size)
    c.set(star.tint ?? TINTS[Math.floor(rand() ** 1.6 * TINTS.length)]).multiplyScalar(star.dim)
    color.push(c.r, c.g, c.b)
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('color', new Float32BufferAttribute(color, 3))
    .setAttribute('aSize', new Float32BufferAttribute(size, 1))
}

function StarPoints({ geometry }: { geometry: BufferGeometry }) {
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uScale: { value: 900 } } }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <points geometry={geometry} material={material} frustumCulled={false} />
}

export function Sky() {
  const geometry = useMemo(
    () =>
      points(3200, (rand) => {
        const y = rand() * 2 - 1, a = rand() * Math.PI * 2, f = Math.sqrt(1 - y * y)
        return { at: [Math.cos(a) * f * 900, y * 900, Math.sin(a) * f * 900], size: 1 + rand() ** 6 * 4.5, dim: 0.25 + rand() ** 3 * 0.75 }
      }),
    [],
  )
  return <StarPoints geometry={geometry} />
}

/** 나선팔을 따라 뿌린 별. 행성 위치와는 무관한 배경이다. */
export function SpiralArms({ count }: { count: number }) {
  const geometry = useMemo(
    () =>
      points(count, (rand) => {
        if (rand() < 0.2) {
          // 가운데는 납작한 구 모양으로 뭉친다.
          const y = rand() * 2 - 1, a = rand() * Math.PI * 2, r = rand() ** 1.7 * 30, f = Math.sqrt(1 - y * y)
          return { at: [Math.cos(a) * f * r, y * r * 0.32 - 4, Math.sin(a) * f * r], size: 0.07 + rand() ** 4 * 0.25, tint: '#ffdcae', dim: 0.45 }
        }
        const r = 14 + rand() ** 0.75 * 190
        const arm = rand() < 0.86 ? Math.floor(rand() * 2) * Math.PI : rand() * Math.PI * 2
        const a = arm + Math.log(r) * 2.4 + (rand() + rand() + rand() - 1.5) * 0.62
        return {
          at: [Math.cos(a) * r, (rand() + rand() - 1) * 3 - 4, Math.sin(a) * r],
          size: 0.1 + rand() ** 4 * 0.5,
          dim: 0.3 + rand() * 0.6,
        }
      }),
    [count],
  )
  return <StarPoints geometry={geometry} />
}

/** 은하 중심의 부드러운 빛 */
export function CoreGlow() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const context = canvas.getContext('2d')!
    const glow = context.createRadialGradient(128, 128, 0, 128, 128, 128)
    glow.addColorStop(0, 'rgb(255 226 180 / .7)')
    glow.addColorStop(0.12, 'rgb(255 205 145 / .26)')
    glow.addColorStop(0.4, 'rgb(190 140 120 / .06)')
    glow.addColorStop(1, 'rgb(90 80 120 / 0)')
    context.fillStyle = glow
    context.fillRect(0, 0, 256, 256)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={[0, -4, 0]} scale={[90, 48, 1]} raycast={() => null}>
      <spriteMaterial map={texture} blending={AdditiveBlending} depthWrite={false} transparent />
    </sprite>
  )
}
