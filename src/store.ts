import { create } from 'zustand'
import type { Appearance, PlanetSummary, Section, SectionKind } from './planet/types'

export type Focus = { kind: SectionKind; index: number } | null
export type Inset = { left: number; right: number; bottom: number }

type Stage = {
  mode: 'galaxy' | 'planet'
  planets: PlanetSummary[]
  /** 이름표를 보여 줄 행성 id */
  nearby: number[]
  hovered: number | null
  /** 날아가서 열 행성 id */
  flyTo: number | null
  /** 지금 무대에 있는 행성. 편집 중에는 저장 전 초안이 그대로 들어온다. */
  look: Appearance | null
  sections: Section[]
  editing: boolean
  focus: Focus
  cut: boolean
  /** 패널에 가려진 픽셀. 행성을 남은 공간 가운데로 옮기는 데 쓴다. */
  inset: Inset
}

export const NO_INSET: Inset = { left: 0, right: 0, bottom: 0 }

export const useStage = create<Stage>(() => ({
  mode: 'galaxy', planets: [], nearby: [], hovered: null, flyTo: null, look: null, sections: [], editing: false, focus: null, cut: false, inset: NO_INSET,
}))
export const setStage = useStage.setState

export const pick = (kind: SectionKind, index: number) => setStage({ focus: { kind, index }, cut: kind === 'stratum' })
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const isCompact = () => matchMedia('(max-width: 820px)').matches
