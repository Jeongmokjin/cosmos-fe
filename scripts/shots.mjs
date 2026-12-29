// 실제 Chrome으로 주요 흐름을 따라가며 화면을 저장한다. 서버 두 개가 떠 있어야 한다.
// 행성을 만들고 지우므로 백엔드는 테스트용 DB로 실행할 것.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.BASE ?? 'http://localhost:5173'
const out = process.env.OUT ?? 'shots'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const problems = new Set()
const open = async (options = { viewport: { width: 1440, height: 860 } }) => {
  const page = await (await browser.newContext(options)).newPage()
  page.setDefaultTimeout(15000)
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.add(m.text().slice(0, 600)))
  page.on('pageerror', (e) => problems.add(String(e)))
  return page
}
const shot = async (page, name, wait = 1800) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}.png` }) }
const name = `목진-${Date.now() % 100000}`
const address = `${base}/${encodeURIComponent(name)}`

async function templates() {
  const page = await open()
  await page.goto(`${base}/create`)
  await page.waitForTimeout(1500)
  for (const [file, label] of [['mercury', '수성'], ['venus', '금성'], ['earth', '지구'], ['mars', '화성'], ['jupiter', '목성'], ['saturn', '토성'], ['uranus', '천왕성'], ['neptune', '해왕성']]) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await shot(page, `template-${file}`, 1300)
  }
}

async function create() {
  const page = await open()
  await page.goto(`${base}/create?name=${encodeURIComponent(name)}`)
  await page.getByRole('tab', { name: '모습' }).click(); await shot(page, '01-looks')
  await page.getByRole('tab', { name: '자기소개' }).click()
  await page.getByLabel('한 줄 소개').fill('3D 웹을 만드는 개발자')
  const add = async (kind, title, body, period) => {
    await page.getByRole('button', { name: `${kind} 추가` }).click()
    const item = page.getByRole('group', { name: new RegExp(`^${kind} \\d`) }).last()
    await item.getByLabel('제목').fill(title)
    await item.getByLabel('내용').fill(body)
    if (period) await item.getByLabel('기간').fill(period)
  }
  await add('대륙', '기술', 'three.js, GLSL, TypeScript, Python'); await add('대륙', '프로젝트', 'cosmos: 행성으로 자기소개하기'); await add('대륙', '취미', '별 보기')
  await shot(page, '02-continents')
  await add('지층', '인턴', '3D 웹 개발', '2026'); await add('지층', '대학', '컴퓨터공학', '2022 ~ 2026'); await add('지층', '첫 코드', 'Hello, world', '2019')
  await shot(page, '03-strata-edit')
  await page.getByRole('tab', { name: '이름 정하기' }).click()
  await page.getByLabel('편집 비밀번호').fill('secret-pw'); await shot(page, '04-name', 700)
  await page.getByRole('button', { name: '우주에 띄우기' }).click()
  await page.waitForURL((u) => decodeURIComponent(u.pathname) === `/${name}`); await shot(page, '05-planet', 2500)
  // 3D 화면의 대륙을 직접 눌러도 열려야 한다.
  await page.mouse.click(720, 430)
  await page.locator('.panel article').waitFor(); await shot(page, '06-continent')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '지층 열어 보기' }).click(); await shot(page, '07-strata')
  await page.locator('.column').getByRole('button', { name: /대학/ }).click(); await shot(page, '08-stratum', 700)
}

async function galaxy() {
  const page = await open()
  await page.goto(base); await shot(page, '09-galaxy', 4000)
  await page.locator('.star-name', { hasText: name }).click()
  await page.waitForURL(address); await page.locator('.identity h1').waitFor()
}

async function phone() {
  const page = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(base); await shot(page, '10-phone-galaxy', 3000)
  await page.goto(address); await shot(page, '11-phone', 2500)
  await page.getByRole('button', { name: '지층 열어 보기' }).click(); await shot(page, '12-phone-strata')
  await page.getByRole('link', { name: '편집' }).click()
  await page.getByLabel('편집 비밀번호').fill('wrong-pw'); await page.getByRole('button', { name: '편집하기' }).click()
  await page.getByText('비밀번호가 맞지 않습니다.').waitFor()
  await page.getByLabel('편집 비밀번호').fill('secret-pw'); await page.getByRole('button', { name: '편집하기' }).click()
  await page.locator('.gate').waitFor({ state: 'detached' }); await shot(page, '13-phone-edit', 1200)
  return page
}

try {
  await Promise.all([templates(), create()])
  const [, mobile] = await Promise.all([galaxy(), phone()])
  await mobile.getByRole('tab', { name: '저장·삭제' }).click()
  await mobile.getByRole('button', { name: '행성 삭제' }).click(); await mobile.getByRole('button', { name: '영구 삭제' }).click()
  await mobile.waitForURL(`${base}/`)
  await mobile.goto(address); await mobile.getByText('빈 우주입니다').waitFor(); await shot(mobile, '14-missing', 400)
} catch (error) {
  process.exitCode = 1
  console.log(String(error))
  for (const page of browser.contexts().flatMap((c) => c.pages()))
    console.log(page.url(), '|', (await page.locator('body').innerText({ timeout: 3000 }).catch(String)).slice(0, 150).replaceAll('\n', ' '))
}
await browser.close()
console.log(problems.size ? [...problems].join('\n---\n') : '콘솔 오류 없음')
