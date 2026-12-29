// 1) 지형을 큐브맵에 굽는 방식과 매 프레임 계산하는 방식의 렌더링 시간 비교  2) 은하 화면의 드로우콜과 프레임 시간
import { chromium } from 'playwright-core'

const base = process.env.BASE ?? 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } })
await page.goto(`${base}/bench/none`)
console.log(await page.evaluate(async () => {
  const S = await import('/src/planet/shaders.ts')
  const B = await import('/src/planet/bake.ts')
  const T = await import('/src/scene/bench-three.ts')
  const { continentRegions } = await import('/src/planet/layout.ts')
  const gl = new T.WebGLRenderer()
  gl.setSize(1024, 1024, false)
  const context = gl.getContext()
  const pixel = new Uint8Array(4)
  const finish = () => context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel)
  const median = (list) => list.sort((a, b) => a - b)[list.length >> 1]
  const regions = continentRegions(4, 33)
  const target = B.createTerrainTarget(1024)
  await B.prepareBake(gl)
  const time = (work) => { finish(); const t = performance.now(); work(); finish(); return performance.now() - t }
  const bake = Array.from({ length: 8 }, () => time(() => B.bakeTerrain(gl, target, 33, false, regions))).slice(2)

  const library = S.bakeFragment.slice(S.bakeFragment.indexOf('float ridged'), S.bakeFragment.indexOf('void main()'))
  const direct = S.surfaceFragment
    .replace('float heightAt', `uniform float uSeed;\n${library}\nvec4 live(vec3 d) { return rocky(d, vec3(uSeed * 1.37, uSeed * 0.71, uSeed * 2.11)); }\nfloat heightAt`)
    .replaceAll(/textureCube\(uMap, ((?:[^()]|\([^()]*\))+)\)/g, 'live($1)')
  const color = (hex) => ({ value: new T.Color(hex) })
  const uniforms = {
    uOne: { value: 1 }, uSeed: { value: 20.39 }, uMap: { value: target.texture }, uTexel: { value: 2.2 / 1024 }, uGas: { value: false },
    uLow: color('#4c6a3c'), uMid: color('#8d7a50'), uHigh: color('#cfc6b4'), uSea: color('#0d3b66'), uAir: color('#6ea8ff'), uCloudColor: color('#fff'), uAccent: color('#fff'),
    uSun: { value: new T.Vector3(0.6, 0.4, 0.7).normalize() }, uRingNormal: { value: new T.Vector3(0, 1, 0) }, uRing: { value: new T.Vector2(1.3, 2) },
    uSeaLevel: { value: 0.5 }, uRelief: { value: 0.55 }, uIce: { value: 0.35 }, uCraters: { value: 0 }, uAirDensity: { value: 0.6 }, uClouds: { value: 0.5 }, uCloudSpin: { value: 0 },
    uRadius: { value: 1 }, uRingOn: { value: 0 }, uFocusAmount: { value: 0 }, uFocus: { value: -1 }, uCount: { value: 4 }, uRegions: { value: B.regionUniform(regions) }, uCutYaw: { value: 0 }, uCutHalf: { value: 0 },
  }
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 10)
  camera.position.z = 3.1
  const result = { '굽기 1회(ms)': +median(bake).toFixed(2) }
  for (const [label, fragmentShader] of [['구운 지형 1프레임(ms)', S.surfaceFragment], ['매 프레임 계산 1프레임(ms)', direct]]) {
    const material = new T.ShaderMaterial({ vertexShader: S.planetVertex, fragmentShader, uniforms })
    const scene = new T.Scene().add(new T.Mesh(new T.SphereGeometry(1, 128, 64), material))
    await gl.compileAsync(scene, camera)
    result[label] = +median(Array.from({ length: 40 }, () => time(() => gl.render(scene, camera))).slice(10)).toFixed(2)
  }
  return result
}))

await page.addInitScript(() => {
  window.frames_ = []
  let last = performance.now()
  const tick = (now) => { window.frames_.push(now - last); last = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
})
await page.goto(base)
await page.getByText('행성 1,000개').waitFor()
await page.waitForTimeout(5000)
console.log('은하', await page.evaluate(() => {
  const f = window.frames_.slice(-300).sort((a, b) => a - b)
  const { calls, triangles } = window.cosmosRenderer.info.render
  return { 드로우콜: calls, 삼각형: triangles, '프레임 중앙값(ms)': +f[f.length >> 1].toFixed(1), '프레임 99%(ms)': +f[Math.floor(f.length * 0.99)].toFixed(1) }
}))
await page.screenshot({ path: 'shots/perf-galaxy.png' })
await browser.close()
