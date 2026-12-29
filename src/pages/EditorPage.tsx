import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError, checkName, createPlanet, deletePlanet, type Draft, editToken, readPlanet, unlockPlanet, updatePlanet } from '../api'
import { NAME_MAX, nameProblem, planetPath, shownAddress } from '../planet/naming'
import { EARTH, TEMPLATES } from '../planet/templates'
import { type Appearance, continentWord, MAX_PER_KIND, type Section, type SectionKind } from '../planet/types'
import { pick, setStage } from '../store'
import { usePanelInset, useTitle } from './hooks'

const DRAFT_KEY = 'cosmos:draft'
const blank: Draft = { tagline: '', appearance: EARTH.appearance, sections: [] }

function savedDraft(): Draft {
  try {
    return { ...blank, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') }
  } catch {
    return blank
  }
}

export function CreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [draft, setDraft] = useState(savedDraft)
  const [name, setName] = useState(params.get('name') ?? '')
  const [password, setPassword] = useState('')
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null)
  useTitle('행성 만들기 | cosmos')

  useEffect(() => sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)), [draft])

  useEffect(() => {
    setCheck(null)
    if (!name) return
    const problem = nameProblem(name)
    if (problem) return setCheck({ ok: false, text: problem })
    const abort = new AbortController()
    const timer = setTimeout(() => {
      checkName(name.trim(), abort.signal).then(
        (r) => setCheck({ ok: r.available, text: r.reason ?? '쓸 수 있는 이름입니다.' }),
        () => {},
      )
    }, 300)
    return () => { clearTimeout(timer); abort.abort() }
  }, [name])

  const save = async () => {
    const problem = nameProblem(name)
    if (problem) throw new Error(problem)
    if (password.length < 6) throw new Error('비밀번호는 6자 이상으로 정해 주세요.')
    const { planet, token } = await createPlanet({ ...draft, name: name.trim(), password })
    editToken.set(planet.id, token)
    sessionStorage.removeItem(DRAFT_KEY)
    navigate(planetPath(planet.name))
  }

  return (
    <Editor title="새 행성" back="/" draft={draft} setDraft={setDraft} save={save} saveLabel="우주에 띄우기" last="이름 정하기">
      <label className="field">
        <span>행성 이름</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX * 3} autoComplete="off" aria-describedby="name-note" />
      </label>
      <p id="name-note" className="hint" data-tone={check ? (check.ok ? 'good' : 'bad') : undefined} aria-live="polite">
        {check?.text ?? '한글, 영문, 숫자, 하이픈(-)을 쓸 수 있고 만든 뒤에는 바꿀 수 없습니다.'}
      </p>
      <p className="address-preview">{shownAddress(name.trim() || '행성-이름')}</p>
      <label className="field">
        <span>편집 비밀번호</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} autoComplete="new-password" />
      </label>
      <p className="hint">6자 이상. 나중에 행성을 고치거나 지울 때 필요하며, 잊어버리면 되찾을 수 없습니다.</p>
    </Editor>
  )
}

export function EditPage() {
  const name = useParams().name ?? ''
  const navigate = useNavigate()
  const [id, setId] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  useTitle(`${name} 편집 | cosmos`)

  useEffect(() => {
    const abort = new AbortController()
    readPlanet(name, abort.signal).then(
      (planet) => {
        setId(planet.id)
        setToken(editToken.get(planet.id))
        setDraft({ tagline: planet.tagline, appearance: planet.appearance, sections: planet.sections })
      },
      (reason) => { if (!abort.signal.aborted) setError(reason.message) },
    )
    return () => abort.abort()
  }, [name])

  if (error) return <main className="notice"><h1>편집할 수 없습니다</h1><p>{error}</p><Link className="button" to="/">우주로 돌아가기</Link></main>
  if (!draft || id === null) return <main className="overlay"><p className="center-note" role="status">행성을 찾는 중</p></main>

  // 토큰이 만료되면 초안은 그대로 두고 비밀번호만 다시 받는다.
  const withToken = async (work: (token: string) => Promise<unknown>) => {
    try {
      await work(token!)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        editToken.clear(id)
        setToken(null)
      }
      throw reason
    }
    navigate(planetPath(name))
  }

  return (
    <>
      <Editor title={name} back={planetPath(name)} draft={draft} setDraft={setDraft} saveLabel="저장" last="저장·삭제" locked={!token} save={() => withToken((t) => updatePlanet(name, draft, t))}>
        <p className="hint">행성 이름은 주소로 쓰이기 때문에 바꿀 수 없습니다.</p>
        {confirming ? (
          <div className="danger" role="group" aria-label="삭제 확인">
            <p>행성과 자기소개가 모두 사라지며 되돌릴 수 없습니다.</p>
            <div className="row">
              <button type="button" className="button destructive" onClick={() => deletePlanet(name, token!).then(() => navigate('/'), (reason) => {
                if (reason.status === 401) { editToken.clear(id); setToken(null) } else setError(reason.message)
              })}>영구 삭제</button>
              <button type="button" className="button" onClick={() => setConfirming(false)}>취소</button>
            </div>
          </div>
        ) : <button type="button" className="text-button" onClick={() => setConfirming(true)}>행성 삭제</button>}
      </Editor>
      {!token && <Unlock name={name} onToken={(t) => { editToken.set(id, t); setToken(t) }} />}
    </>
  )
}

function Unlock({ name, onToken }: { name: string; onToken: (token: string) => void }) {
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      onToken((await unlockPlanet(name, password)).token)
    } catch (reason) {
      setProblem((reason as Error).message)
      setBusy(false)
    }
  }
  return (
    <div className="gate">
      <form onSubmit={submit} aria-label="비밀번호 확인">
        <h2>{name}의 주인인가요?</h2>
        <label className="field">
          <span>편집 비밀번호</span>
          <input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {problem && <p className="hint" data-tone="bad" role="alert">{problem}</p>}
        <div className="row">
          <button className="button primary" disabled={busy || !password}>편집하기</button>
          <Link className="button" to={planetPath(name)}>돌아가기</Link>
        </div>
      </form>
    </div>
  )
}

type EditorProps = {
  title: string
  back: string
  draft: Draft
  setDraft: (draft: Draft) => void
  save: () => Promise<unknown>
  saveLabel: string
  last: string
  locked?: boolean
  children: ReactNode
}
const TABS = ['템플릿', '모습', '자기소개'] as const

function Editor({ title, back, draft, setDraft, save, saveLabel, last, locked, children }: EditorProps) {
  const [tab, setTab] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const panel = useRef<HTMLFormElement>(null)
  usePanelInset(panel, 'left', 'editor')

  useEffect(() => setStage({ mode: 'planet', editing: true, focus: null, cut: false }), [])
  useEffect(() => setStage({ look: draft.appearance, sections: draft.sections }), [draft])

  const look = draft.appearance
  const change = (part: Partial<Appearance>) => setDraft({ ...draft, appearance: { ...look, ...part } })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setProblem('')
    if (draft.sections.some((s) => !s.title.trim())) {
      setTab(2)
      return setProblem('제목이 비어 있는 항목이 있습니다.')
    }
    setBusy(true)
    try {
      await save()
    } catch (reason) {
      setProblem((reason as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="overlay editor" inert={locked}>
      <form className="panel left" ref={panel} onSubmit={submit}>
        <header>
          <Link to={back} className="back">돌아가기</Link>
          <h1>{title}</h1>
        </header>
        <div className="tabs" role="tablist">
          {[...TABS, last].map((label, i) => (
            <button key={label} type="button" role="tab" aria-selected={tab === i} onClick={() => { setTab(i); if (i !== 2) setStage({ focus: null, cut: false }) }}>{label}</button>
          ))}
        </div>
        <div className="scroll" role="tabpanel" aria-label={[...TABS, last][tab]}>
          {tab === 0 && <Templates look={look} onPick={(appearance) => setDraft({ ...draft, appearance })} />}
          {tab === 1 && <Looks look={look} change={change} />}
          {tab === 2 && <Sections draft={draft} setDraft={setDraft} />}
          {tab === 3 && children}
        </div>
        <footer>
          {problem && <p className="hint" data-tone="bad" role="alert">{problem}</p>}
          {tab < 3
            ? <button key="next" type="button" className="button" onClick={() => { setTab(tab + 1); setStage({ focus: null, cut: false }) }}>다음: {[...TABS, last][tab + 1]}</button>
            : <button key="save" className="button primary" disabled={busy}>{busy ? '저장하는 중' : saveLabel}</button>}
        </footer>
      </form>
    </main>
  )
}

function Templates({ look, onPick }: { look: Appearance; onPick: (look: Appearance) => void }) {
  return (
    <>
      <p className="hint">태양계 행성 하나를 골라 시작하세요. 모습만 바뀌고 작성한 소개는 그대로 남습니다.</p>
      <div className="templates">
        {TEMPLATES.map(({ id, label, appearance: a }) => {
          const bands = a.kind === 'gas'
            ? `linear-gradient(8deg, ${a.lowColor}, ${a.highColor} 28%, ${a.midColor} 45%, ${a.lowColor} 60%, ${a.highColor} 78%, ${a.midColor})`
            : `radial-gradient(circle at 60% 60%, ${a.midColor} 0 22%, transparent 40%), radial-gradient(circle at 25% 35%, ${a.lowColor} 0 18%, transparent 36%), ${a.seaLevel ? a.seaColor : a.highColor}`
          return (
            <button key={id} type="button" aria-pressed={a.seed === look.seed && a.kind === look.kind} onClick={() => onPick(a)}>
              <i data-ring={a.ring} style={{ background: bands, width: 22 + a.radius * 14, height: 22 + a.radius * 14, color: a.ringColor }} />
              {label}
            </button>
          )
        })}
      </div>
    </>
  )
}

function Looks({ look, change }: { look: Appearance; change: (part: Partial<Appearance>) => void }) {
  const slider = (label: string, key: keyof Appearance, min = 0, max = 1, step = 0.01) => (
    <label className="slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={look[key] as number} onChange={(e) => change({ [key]: Number(e.target.value) })} />
    </label>
  )
  const color = (label: string, key: keyof Appearance) => (
    <label className="color">
      <input type="color" value={look[key] as string} onChange={(e) => change({ [key]: e.target.value })} />
      <span>{label}</span>
    </label>
  )
  const gas = look.kind === 'gas'
  return (
    <>
      <fieldset>
        <legend>바탕</legend>
        <div className="choice">
          <button type="button" aria-pressed={!gas} onClick={() => change({ kind: 'rocky' })}>암석 행성</button>
          <button type="button" aria-pressed={gas} onClick={() => change({ kind: 'gas' })}>가스 행성</button>
        </div>
        {slider('크기', 'radius', 0.5, 2)}
        <button type="button" className="button" onClick={() => change({ seed: Math.floor(Math.random() * 10000) })}>{gas ? '무늬' : '지형'} 새로 뽑기</button>
      </fieldset>
      <fieldset>
        <legend>색</legend>
        <div className="colors">
          {color(gas ? '어두운 띠' : '낮은 땅', 'lowColor')}
          {color(gas ? '중간 띠' : '중간 땅', 'midColor')}
          {color(gas ? '밝은 띠' : '높은 땅', 'highColor')}
          {gas && color('폭풍', 'seaColor')}
        </div>
      </fieldset>
      <fieldset>
        <legend>{gas ? '무늬' : '바다·지형'}</legend>
        {!gas && slider('바다 높이', 'seaLevel')}
        {!gas && look.seaLevel >= 0.01 && <div className="colors">{color('바다', 'seaColor')}</div>}
        {slider(gas ? '무늬 선명도' : '굴곡', 'relief')}
        {!gas && slider('극지방 얼음', 'ice')}
        {!gas && slider('크레이터', 'craters')}
      </fieldset>
      <fieldset>
        <legend>대기{!gas && '·구름'}</legend>
        {slider('대기 농도', 'atmosphere')}
        {!gas && slider('구름 양', 'clouds')}
        <div className="colors">{color('대기', 'atmosphereColor')}{!gas && color('구름', 'cloudColor')}</div>
      </fieldset>
      <fieldset>
        <legend>고리·위성</legend>
        <label className="check"><input type="checkbox" checked={look.ring} onChange={(e) => change({ ring: e.target.checked })} /> 고리 두르기</label>
        {look.ring && <>{slider('고리 너비', 'ringSize')}<div className="colors">{color('고리', 'ringColor')}</div></>}
        <label className="slider">
          <span>위성 {look.moons}개</span>
          <input type="range" min={0} max={4} step={1} value={look.moons} onChange={(e) => change({ moons: Number(e.target.value) })} />
        </label>
      </fieldset>
    </>
  )
}

function Sections({ draft, setDraft }: { draft: Draft; setDraft: (draft: Draft) => void }) {
  const word = continentWord(draft.appearance.kind)
  const groups: [SectionKind, string, string][] = [
    ['continent', word, `기술, 프로젝트처럼 주제별로 적습니다. 하나마다 행성에 ${word} 하나가 생깁니다.`],
    ['stratum', '지층', '경력이나 학력처럼 순서가 있는 이력을 적습니다. 맨 위가 최근이고 아래로 갈수록 오래된 기록입니다.'],
  ]
  // 화면과 저장 순서가 같도록 항상 대륙, 지층 순으로 모아 둔다.
  const put = (kind: SectionKind, items: Section[]) => {
    const other = draft.sections.filter((s) => s.kind !== kind)
    setDraft({ ...draft, sections: kind === 'continent' ? [...items, ...other] : [...other, ...items] })
  }
  return (
    <>
      <label className="field">
        <span>한 줄 소개</span>
        <input value={draft.tagline} maxLength={80} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
      </label>
      {groups.map(([kind, label, help]) => {
        const items = draft.sections.filter((s) => s.kind === kind)
        const edit = (i: number, part: Partial<Section>) => put(kind, items.map((s, j) => (i === j ? { ...s, ...part } : s)))
        const move = (i: number, by: number) => {
          const next = [...items]
          ;[next[i], next[i + by]] = [next[i + by], next[i]]
          put(kind, next)
          pick(kind, i + by)
        }
        return (
          <section key={kind} className="group">
            <h2>{label}</h2>
            <p className="hint">{help}</p>
            {items.map((s, i) => (
              <div className="item" key={i} onFocus={() => pick(kind, i)} role="group" aria-label={`${label} ${i + 1}`}>
                <div className="item-head">
                  <input value={s.title} maxLength={40} placeholder="제목" aria-label="제목" onChange={(e) => edit(i, { title: e.target.value })} />
                  <button type="button" aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" aria-label="아래로" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button type="button" aria-label="삭제" onClick={() => { put(kind, items.filter((_, j) => j !== i)); setStage({ focus: null, cut: false }) }}>×</button>
                </div>
                {kind === 'stratum' && <input value={s.period} maxLength={40} placeholder="기간 (예: 2022 ~ 2026)" aria-label="기간" onChange={(e) => edit(i, { period: e.target.value })} />}
                <textarea value={s.body} maxLength={2000} rows={3} placeholder="내용" aria-label="내용" onChange={(e) => edit(i, { body: e.target.value })} />
                <input type="url" value={s.link} maxLength={300} placeholder="링크 (https://…)" aria-label="링크" onChange={(e) => edit(i, { link: e.target.value })} />
              </div>
            ))}
            {items.length < MAX_PER_KIND
              ? <button type="button" className="button" onClick={() => { put(kind, [...items, { kind, title: '', period: '', body: '', link: '' }]); pick(kind, items.length) }}>{label} 추가</button>
              : <p className="hint">{label}은 {MAX_PER_KIND}개까지 만들 수 있습니다.</p>}
          </section>
        )
      })}
    </>
  )
}
