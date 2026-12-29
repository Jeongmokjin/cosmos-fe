// 셰이더별 최초 컴파일 시간을 잰다. 매번 상수를 바꿔 브라우저의 셰이더 캐시를 피한다.
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/favicon-bench`)
const names = ['bakeFragment', 'surfaceFragment', 'cloudFragment', 'airFragment', 'ringFragment', 'strataFragment', 'farFragment']
for (const name of names) {
  const run = page.evaluate(async (name) => {
    const shaders = await import('/src/planet/shaders.ts')
    const T = await import('/src/scene/bench-three.ts')
    const gl = new T.WebGLRenderer()
    const nonce = (1 + Math.random() * 1e-3).toFixed(9)
    const fragmentShader = shaders[name].replace(/gl_FragColor = ([^;]+);/, `gl_FragColor = (${'$1'}) * ${nonce};`)
    const material = new T.ShaderMaterial({ vertexShader: name === 'farFragment' ? shaders.farVertex : shaders.planetVertex, fragmentShader })
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, 1)
    const scene = new T.Scene().add(name === 'farFragment' ? mesh : new T.Mesh(mesh.geometry, material))
    const start = performance.now()
    gl.compile(scene, new T.PerspectiveCamera())
    const context = gl.getContext()
    for (const program of gl.info.programs) context.getProgramParameter(program.program, context.LINK_STATUS)
    return Math.round(performance.now() - start)
  }, name)
  console.log(name.padEnd(16), await Promise.race([run, new Promise((r) => setTimeout(() => r('50초 초과'), 50000))]), 'ms')
}
await browser.close()
