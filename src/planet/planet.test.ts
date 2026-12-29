import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { CORE_RADIUS, continentRegions, galaxyPosition, regionAt, stratumAt, stratumMiddle } from './layout'
import { nameProblem, planetPath } from './naming'
import { TEMPLATES } from './templates'

describe('행성 이름', () => {
  it.each(['목진행성', 'my-planet', '별1', '목진행성'.normalize('NFD')])('%s 허용', (n) => expect(nameProblem(n)).toBeNull())
  it.each(['', 'a b', '-a', 'a-', 'a--b', 'a/b', 'ㅋㅋ', '🪐', '가'.repeat(21)])('%s 거부', (n) => expect(nameProblem(n)).not.toBeNull())
  it('한글 이름을 주소로 인코딩한다', () => expect(planetPath('별')).toBe('/%EB%B3%84'))
})

describe('대륙', () => {
  it.each([1, 2, 3, 5, 8])('%i개일 때 각 중심은 자기 대륙으로 판정된다', (n) => {
    for (const seed of [0, 33, 9999]) {
      const regions = continentRegions(n, seed)
      regions.forEach((r, i) => {
        expect(r.center.length()).toBeCloseTo(1)
        expect(regionAt(r.center, regions)).toBe(i)
      })
    }
  })
  it('대륙이 없거나 먼바다면 선택되지 않는다', () => {
    expect(regionAt(new Vector3(0, 1, 0), [])).toBeNull()
    const one = continentRegions(1, 0)
    expect(regionAt(one[0].center.clone().negate(), one)).toBeNull()
  })
})

describe('지층', () => {
  it.each([1, 3, 8])('%i개 층의 가운데는 그 층으로 판정된다', (n) => {
    for (let i = 0; i < n; i++) expect(stratumAt(stratumMiddle(i, n), n)).toBe(i)
  })
  it('핵과 바깥은 지층이 아니다', () => {
    expect(stratumAt(CORE_RADIUS / 2, 3)).toBeNull()
    expect(stratumAt(1.2, 3)).toBeNull()
  })
})

it('행성 1,000개가 서로 겹치지 않는다', () => {
  const all = Array.from({ length: 1000 }, (_, i) => galaxyPosition(i + 1))
  let nearest = Infinity
  all.forEach((a, i) => { for (let j = i + 1; j < all.length; j++) nearest = Math.min(nearest, a.distanceTo(all[j])) })
  // 가장 큰 행성의 지름은 (0.75 + 2 × 0.65) × 2 = 4.1
  expect(nearest).toBeGreaterThan(4.1)
})

it('템플릿은 태양계 행성 8개다', () => {
  expect(TEMPLATES.map((t) => t.label)).toEqual(['수성', '금성', '지구', '화성', '목성', '토성', '천왕성', '해왕성'])
})
