import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listPlanets } from '../api'
import { planetPath } from '../planet/naming'
import { NO_INSET, setStage, useStage } from '../store'
import { useTitle } from './hooks'

export function HomePage() {
  const planets = useStage((s) => s.planets)
  const [state, setState] = useState<'loading' | 'ready' | string>('loading')
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  useTitle('cosmos')

  useEffect(() => {
    setStage({ mode: 'galaxy', look: null, sections: [], focus: null, cut: false, editing: false, flyTo: null, hovered: null, inset: NO_INSET })
    const abort = new AbortController()
    listPlanets(abort.signal).then(
      (list) => { setStage({ planets: list }); setState('ready') },
      (error) => { if (!abort.signal.aborted) setState(error.message) },
    )
    return () => abort.abort()
  }, [])

  const wanted = query.normalize('NFC').trim().toLowerCase()
  const found = wanted ? planets.filter((p) => p.name.toLowerCase().includes(wanted)).slice(0, 6) : []
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const exact = planets.find((p) => p.name.toLowerCase() === wanted) ?? found[0]
    if (wanted) navigate(planetPath(exact?.name ?? query.trim()))
  }

  return (
    <main className="overlay home">
      <header className="top">
        <h1 className="wordmark">cosmos</h1>
        <form className="search" role="search" onSubmit={submit}>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="행성 찾기" aria-label="행성 이름으로 찾기" />
          {wanted && state === 'ready' && (
            <ul>
              {found.map((p) => <li key={p.id}><Link to={planetPath(p.name)}>{p.name}<small>{p.tagline}</small></Link></li>)}
              {!found.length && <li className="empty">그런 이름의 행성이 없습니다.</li>}
            </ul>
          )}
        </form>
        <Link className="button primary" to="/create">행성 만들기</Link>
      </header>
      {state !== 'loading' && state !== 'ready' && <p className="center-note" role="alert">{state}</p>}
      {state === 'ready' && !planets.length && (
        <div className="center-note">
          <p className="big">아직 아무도 살지 않는 우주입니다.</p>
          <p>첫 번째 행성을 만들어 보세요.</p>
        </div>
      )}
      {!!planets.length && (
        <footer className="bottom">
          <p>행성 {planets.length.toLocaleString()}개</p>
          <p className="desktop-only">드래그로 회전, 휠로 확대, W A S D로 이동</p>
          <p className="touch-only">한 손가락으로 회전, 두 손가락으로 확대·이동</p>
        </footer>
      )}
    </main>
  )
}
