import { Color, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { farFragment, farVertex } from '../planet/shaders'
import type { Appearance } from '../planet/types'

/** 모양이 제각각인 행성들을 인스턴스 속성으로 담아 한 번에 그린다. */
export function createFarPlanets(looks: Appearance[], central: boolean, sun = new Vector3(1, 0, 0), detail = 32) {
  const geometry = new SphereGeometry(1, detail, detail / 2)
  const color = new Color()
  const fill = (size: number, write: (look: Appearance) => number[]) =>
    new InstancedBufferAttribute(new Float32Array(looks.flatMap(write)), size)
  const rgb = (hex: string) => color.set(hex).toArray() as number[]
  geometry.setAttribute('aLow', fill(3, (l) => rgb(l.lowColor)))
  geometry.setAttribute('aMid', fill(3, (l) => rgb(l.midColor)))
  geometry.setAttribute('aHigh', fill(3, (l) => rgb(l.highColor)))
  geometry.setAttribute('aSea', fill(3, (l) => rgb(l.seaColor)))
  geometry.setAttribute('aAir', fill(4, (l) => [...rgb(l.atmosphereColor), l.atmosphere]))
  geometry.setAttribute('aLook', fill(4, (l) => [(l.seed * 0.618) % 97, l.seaLevel, l.kind === 'gas' ? 1 : 0, l.ice]))
  const material = new ShaderMaterial({
    vertexShader: farVertex,
    fragmentShader: farFragment,
    uniforms: { uOne: { value: 1 }, uSun: { value: sun }, uCentral: { value: central ? 1 : 0 } },
  })
  return new InstancedMesh(geometry, material, looks.length)
}

export function disposeMesh(mesh: InstancedMesh) {
  mesh.geometry.dispose()
  ;(mesh.material as ShaderMaterial).dispose()
  mesh.dispose()
}
