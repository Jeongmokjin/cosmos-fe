import type { Appearance } from './types'

export type Template = { id: string; label: string; appearance: Appearance }

const base: Appearance = {
  kind: 'rocky', seed: 1, radius: 1,
  lowColor: '#4c6a3c', midColor: '#8d7a50', highColor: '#cfc6b4',
  seaColor: '#0d3b66', seaLevel: 0, relief: 0.5, ice: 0, craters: 0,
  atmosphereColor: '#6ea8ff', atmosphere: 0, cloudColor: '#ffffff', clouds: 0,
  ring: false, ringColor: '#cdb993', ringSize: 0.5, moons: 0,
}

const template = (id: string, label: string, look: Partial<Appearance>): Template => ({
  id, label, appearance: { ...base, ...look },
})

/** 크기는 실제 비율이 아니라 순서만 따른다. 실제 비율이면 수성이 거의 보이지 않는다. */
export const TEMPLATES: Template[] = [
  template('mercury', '수성', {
    seed: 11, radius: 0.6, lowColor: '#5f5a55', midColor: '#8b847b', highColor: '#b9b1a6',
    relief: 0.45, craters: 1,
  }),
  template('venus', '금성', {
    seed: 22, radius: 0.94, lowColor: '#9a5a24', midColor: '#c98a3f', highColor: '#ecc67d',
    relief: 0.35, craters: 0.1, atmosphereColor: '#f3c777', atmosphere: 0.85,
    cloudColor: '#f2dcae', clouds: 0.85,
  }),
  template('earth', '지구', {
    seed: 33, radius: 1, seaLevel: 0.5, relief: 0.55, ice: 0.35,
    atmosphere: 0.65, clouds: 0.5, moons: 1,
  }),
  template('mars', '화성', {
    seed: 44, radius: 0.72, lowColor: '#7c3a20', midColor: '#b5603a', highColor: '#dda073',
    relief: 0.75, ice: 0.18, craters: 0.35, atmosphereColor: '#e0a27e', atmosphere: 0.22,
    clouds: 0.08, cloudColor: '#f0d5c0', moons: 2,
  }),
  template('jupiter', '목성', {
    kind: 'gas', seed: 55, radius: 1.9, lowColor: '#96613f', midColor: '#d9b48c', highColor: '#f1e6d3',
    seaColor: '#b4512f', relief: 0.7, atmosphereColor: '#e5c29a', atmosphere: 0.3, moons: 4,
  }),
  template('saturn', '토성', {
    kind: 'gas', seed: 66, radius: 1.6, lowColor: '#b0915f', midColor: '#d9c08c', highColor: '#efe1b8',
    seaColor: '#c49a5c', relief: 0.25, atmosphereColor: '#ead7a4', atmosphere: 0.3,
    ring: true, ringColor: '#d8c49c', ringSize: 0.8, moons: 3,
  }),
  template('uranus', '천왕성', {
    kind: 'gas', seed: 77, radius: 1.3, lowColor: '#86c5cc', midColor: '#a5dbe0', highColor: '#c8edef',
    seaColor: '#e2f7f7', relief: 0.08, atmosphereColor: '#a8e4ea', atmosphere: 0.45,
    ring: true, ringColor: '#7d8d94', ringSize: 0.2, moons: 2,
  }),
  template('neptune', '해왕성', {
    kind: 'gas', seed: 88, radius: 1.25, lowColor: '#2546a8', midColor: '#3c6cd6', highColor: '#7fa8f0',
    seaColor: '#16307c', relief: 0.35, atmosphereColor: '#5c8dff', atmosphere: 0.55, moons: 1,
  }),
]

export const EARTH = TEMPLATES[2]
