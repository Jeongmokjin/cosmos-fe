import type { Appearance } from './types'

// 글자 화면에서도 쓰는 파일이라 three.js를 불러오지 않는다. 불러오면 첫 화면 번들이 크게 늘어난다.
const HOT = [194, 65, 15]
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)

/** 표면색에서 시작해 깊어질수록 달아오르는 지층 색. 0번이 표면 바로 아래다. */
export function stratumColors(look: Appearance, count: number): string[] {
  const surface = mix(rgb(look.midColor), rgb(look.lowColor), 0.5)
  return Array.from({ length: count }, (_, i) => {
    const depth = count === 1 ? 0.2 : i / (count - 1)
    const shade = i % 2 ? 0.7 : 1
    return `rgb(${mix(surface, HOT, depth * 0.85).map((v) => Math.round(v * shade)).join(', ')})`
  })
}
