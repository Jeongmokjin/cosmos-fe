import { Vector3 } from 'three'

export type Region = { center: Vector3; radius: number }

const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/**
 * 자기소개 항목 수만큼 대륙 중심을 구면에 고르게 놓는다.
 * 셰이더(지형 생성)와 클릭 판정이 같은 값을 쓰므로 보이는 땅과 눌리는 땅이 일치한다.
 */
export function continentRegions(count: number, seed: number): Region[] {
  const radius = Math.min(0.72, 1.2 / Math.sqrt(count))
  return Array.from({ length: count }, (_, i) => {
    // 극지방은 얼음에 덮이고 잘 보이지 않으므로 위도를 좁힌다.
    const y = count === 1 ? 0.15 : (1 - (2 * (i + 0.5)) / count) * 0.72
    const angle = i * GOLDEN + seed * 1.7
    const flat = Math.sqrt(1 - y * y)
    return { center: new Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat), radius }
  })
}

export function regionAt(direction: Vector3, regions: Region[]): number | null {
  let best = -1
  let bestAngle = Infinity
  regions.forEach((region, i) => {
    const angle = direction.angleTo(region.center)
    if (angle < bestAngle) [best, bestAngle] = [i, angle]
  })
  return best >= 0 && bestAngle < regions[best].radius * 1.1 ? best : null
}

export const CORE_RADIUS = 0.2
export const CRUST_RADIUS = 0.965

/** 단면에서 중심까지의 거리(0~1)가 몇 번째 지층인지. 0번이 표면 바로 아래(최근)다. */
export function stratumAt(distance: number, count: number): number | null {
  if (distance < CORE_RADIUS || distance > 1 || count === 0) return null
  const depth = (CRUST_RADIUS - distance) / (CRUST_RADIUS - CORE_RADIUS)
  return Math.min(count - 1, Math.max(0, Math.floor(depth * count)))
}

export const stratumMiddle = (index: number, count: number) =>
  CRUST_RADIUS - ((index + 0.5) / count) * (CRUST_RADIUS - CORE_RADIUS)

/** order번째(1부터) 행성의 자리. 해바라기 씨앗 배열이라 행성이 늘어나도 서로 겹치지 않고 바깥으로 퍼진다. */
export function galaxyPosition(order: number): Vector3 {
  const r = 4.6 * Math.sqrt(order + 7)
  const angle = order * GOLDEN + r * 0.012
  const lift = (((order * 0.754877666) % 1) - 0.5) * 5
  return new Vector3(Math.cos(angle) * r, lift, Math.sin(angle) * r)
}
