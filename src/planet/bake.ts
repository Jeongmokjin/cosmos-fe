import { BackSide, CubeCamera, HalfFloatType, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector4, WebGLCubeRenderTarget, type WebGLRenderer } from 'three'
import type { Region } from './layout'
import { bakeFragment, planetVertex } from './shaders'

/** 셰이더 배열 유니폼은 길이가 고정이라 빈 자리를 채운다. */
export function regionUniform(regions: Region[]): Vector4[] {
  return Array.from({ length: 8 }, (_, i) => {
    const r = regions[i]
    return r ? new Vector4(r.center.x, r.center.y, r.center.z, r.radius) : new Vector4()
  })
}

const material = new ShaderMaterial({
  vertexShader: planetVertex,
  fragmentShader: bakeFragment,
  side: BackSide,
  depthTest: false,
  toneMapped: false,
  uniforms: {
    uOne: { value: 1 }, uSeed: { value: 0 }, uGas: { value: false }, uCount: { value: 0 }, uRegions: { value: regionUniform([]) },
  },
})
const scene = new Scene()
scene.add(new Mesh(new SphereGeometry(1, 64, 32), material))

const compiled = new WeakMap<WebGLRenderer, Promise<unknown>>()

/** 지형 셰이더를 화면을 멈추지 않고 미리 컴파일한다. 끝난 뒤에 bakeTerrain을 불러야 한다. */
export function prepareBake(gl: WebGLRenderer): Promise<unknown> {
  let job = compiled.get(gl)
  if (!job) {
    // 출력 색 공간이 렌더 타깃에 따라 달라 별도 프로그램이 되므로, 실제로 쓸 형식을 지정하고 컴파일한다.
    const probe = createTerrainTarget(4)
    const before = gl.getRenderTarget()
    gl.setRenderTarget(probe)
    job = gl.compileAsync(scene, new PerspectiveCamera()).finally(() => probe.dispose())
    gl.setRenderTarget(before)
    compiled.set(gl, job)
  }
  return job
}

export function bakeTerrain(gl: WebGLRenderer, target: WebGLCubeRenderTarget, seed: number, gas: boolean, regions: Region[]) {
  material.uniforms.uSeed.value = (seed * 0.6180339887) % 97
  material.uniforms.uGas.value = gas
  material.uniforms.uCount.value = regions.length
  material.uniforms.uRegions.value = regionUniform(regions)
  new CubeCamera(0.1, 10, target).update(gl, scene)
}

export const createTerrainTarget = (size: number) =>
  new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, depthBuffer: false })
