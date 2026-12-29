import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, readPlanet } from '../api'
import { stratumColors } from '../planet/strataColor'
import { nameProblem, planetPath, shareUrl, shownHost } from '../planet/naming'
import { continentWord, type Planet, type Section } from '../planet/types'
import { pick, setStage, useStage } from '../store'
import { usePanelInset, useTitle } from './hooks'

export function PlanetPage() {
  const name = useParams().name ?? ''
  const [planet, setPlanet] = useState<Planet | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const { focus, cut } = useStage()
  const panel = useRef<HTMLElement>(null)
  useTitle(planet ? `${planet.name} | cosmos` : 'cosmos')

  useEffect(() => {
    const abort = new AbortController()
    setStage({ mode: 'planet', look: null, focus: null, cut: false, editing: false })
    readPlanet(name, abort.signal).then(
      (found) => {
        setPlanet(found)
        setStage({ look: found.appearance, sections: found.sections })
      },
      (reason) => { if (!abort.signal.aborted) setError(reason) },
    )
    return () => abort.abort()
  }, [name])

  const continents = planet?.sections.filter((s) => s.kind === 'continent') ?? []
  const strata = planet?.sections.filter((s) => s.kind === 'stratum') ?? []
  const continent = focus?.kind === 'continent' ? continents[focus.index] : undefined
  const panelOpen = cut || !!continent
  usePanelInset(panel, 'right', panelOpen)
  const close = () => setStage({ focus: null, cut: false })

  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('keydown', escape)
    return () => removeEventListener('keydown', escape)
  }, [])

  if (error)
    return (
      <main className="notice">
        <h1>{error.status === 404 ? '빈 우주입니다' : '행성을 불러오지 못했습니다'}</h1>
        <p>{error.status === 404 ? `‘${name}’ 행성은 아직 없습니다.` : error.message}</p>
        <div className="row">
          {error.status === 404 && !nameProblem(name) && <Link className="button primary" to={`/create?name=${encodeURIComponent(name)}`}>이 이름으로 만들기</Link>}
          <Link className="button" to="/">우주로 돌아가기</Link>
        </div>
      </main>
    )
  if (!planet) return <main className="overlay"><p className="center-note" role="status">행성을 찾는 중</p></main>

  return (
    <main className="overlay planet" data-panel={panelOpen}>
      <header className="top">
        <Link className="wordmark" to="/">cosmos</Link>
        <div className="row end">
          <CopyAddress name={planet.name} />
          <Link className="button" to={`${planetPath(planet.name)}/edit`}>편집</Link>
        </div>
      </header>

      <section className="identity">
        <h1>{planet.name}</h1>
        {planet.tagline && <p className="tagline">{planet.tagline}</p>}
        {!!continents.length && (
          <nav aria-label={continentWord(planet.appearance.kind)}>
            {continents.map((s, i) => (
              <button key={i} aria-pressed={continent === s} onClick={() => pick('continent', i)}>{s.title}</button>
            ))}
          </nav>
        )}
        {!!strata.length && (
          <button className="button" aria-pressed={cut} onClick={() => (cut ? close() : setStage({ cut: true, focus: null }))}>
            {cut ? '지층 닫기' : '지층 열어 보기'}
          </button>
        )}
      </section>

      {panelOpen && (
        <aside className="panel" ref={panel} aria-live="polite">
          <button className="close" onClick={close} aria-label="닫기">×</button>
          {continent && <Content section={continent} />}
          {cut && (
            <>
              <h2>지층</h2>
              <p className="hint">위쪽이 최근, 아래로 갈수록 오래된 기록입니다.</p>
              <StrataColumn strata={strata} planet={planet} selected={focus?.kind === 'stratum' ? focus.index : null} />
            </>
          )}
        </aside>
      )}
    </main>
  )
}

function Content({ section }: { section: Section }) {
  return (
    <article>
      <h2>{section.title}</h2>
      {section.body && <p className="body">{section.body}</p>}
      <SectionLink href={section.link} />
    </article>
  )
}

function SectionLink({ href }: { href: string }) {
  if (!/^https?:\/\//i.test(href)) return null
  return <a className="out" href={href} target="_blank" rel="noopener noreferrer">{href.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}</a>
}

function StrataColumn({ strata, planet, selected }: { strata: Section[]; planet: Planet; selected: number | null }) {
  const colors = stratumColors(planet.appearance, strata.length)
  return (
    <ol className="column">
      {strata.map((s, i) => (
        <li key={i} style={{ '--layer': colors[i] } as CSSProperties} data-open={selected === i}>
          <button aria-expanded={selected === i} onClick={() => (selected === i ? setStage({ focus: null }) : pick('stratum', i))}>
            <strong>{s.title}</strong>
            {s.period && <span>{s.period}</span>}
          </button>
          {selected === i && (s.body || s.link) && <div><p className="body">{s.body}</p><SectionLink href={s.link} /></div>}
        </li>
      ))}
    </ol>
  )
}

function CopyAddress({ name }: { name: string }) {
  const [note, setNote] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(name))
      setNote('복사했습니다')
    } catch {
      setNote('복사하지 못했습니다')
    }
    setTimeout(() => setNote(''), 1800)
  }
  return <button className="address" onClick={copy} title="주소 복사"><span><i>{shownHost}</i>/{name}</span><em aria-live="polite">{note || '복사'}</em></button>
}
