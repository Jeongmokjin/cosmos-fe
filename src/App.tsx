import { Component, lazy, type ReactNode, Suspense } from 'react'
import { Route, Routes, useNavigate, useParams } from 'react-router'
import { CreatePage, EditPage } from './pages/EditorPage'
import { HomePage } from './pages/HomePage'
import { PlanetPage } from './pages/PlanetPage'
import { planetPath } from './planet/naming'
import { LabelLayer } from './scene/labels'

// three.js가 커서 화면 글자를 먼저 보여 주고 나중에 불러온다.
const Universe = lazy(() => import('./scene/Universe'))

/** WebGL을 쓸 수 없는 환경에서도 글로 된 자기소개는 읽을 수 있어야 한다. */
class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <p className="no-webgl">이 브라우저에서는 3D 화면을 표시할 수 없습니다.</p> : this.props.children
  }
}

// 다른 행성으로 이동할 때 이전 행성의 상태가 남지 않도록 이름을 key로 쓴다.
const PlanetRoute = () => <PlanetPage key={useParams().name} />
const EditRoute = () => <EditPage key={useParams().name} />

export function App() {
  const navigate = useNavigate()
  return (
    <>
      <div className="stage">
        <CanvasBoundary>
          <Suspense fallback={null}>
            <Universe onOpen={(name) => navigate(planetPath(name))} />
          </Suspense>
          <LabelLayer />
        </CanvasBoundary>
      </div>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/:name" element={<PlanetRoute />} />
        <Route path="/:name/edit" element={<EditRoute />} />
        <Route path="*" element={<main className="notice"><h1>길을 잃었습니다</h1><p>이 주소에는 아무것도 없습니다.</p><a className="button" href="/">우주로 돌아가기</a></main>} />
      </Routes>
    </>
  )
}
