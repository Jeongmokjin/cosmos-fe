export type Appearance = {
  kind: 'rocky' | 'gas'
  seed: number
  radius: number
  lowColor: string
  midColor: string
  highColor: string
  seaColor: string
  seaLevel: number
  relief: number
  ice: number
  craters: number
  atmosphereColor: string
  atmosphere: number
  cloudColor: string
  clouds: number
  ring: boolean
  ringColor: string
  ringSize: number
  moons: number
}

export type SectionKind = 'continent' | 'stratum'

export type Section = {
  kind: SectionKind
  title: string
  period: string
  body: string
  link: string
}

export type PlanetSummary = { id: number; name: string; tagline: string; appearance: Appearance }
export type Planet = PlanetSummary & { sections: Section[] }

export const MAX_PER_KIND = 8

/** 가스 행성에는 땅이 없으므로 대륙 대신 폭풍으로 부른다. */
export const continentWord = (kind: Appearance['kind']) => (kind === 'gas' ? '폭풍' : '대륙')
