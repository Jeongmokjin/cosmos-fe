import type { PerspectiveCamera, Vector3 } from 'three'
import { pick, setStage, useStage } from '../store'

const elements = new Map<string, HTMLElement>()

/**
 * 이름표는 캔버스 위 DOM 층 하나에 모으고, 위치만 매 프레임 직접 옮긴다.
 * drei의 Html은 이름표마다 React 루트를 만들어, 화면을 바꿀 때 해제 순서가 꼬였다.
 */
export function placeLabel(key: string, world: Vector3, camera: PerspectiveCamera, size: { width: number; height: number }, opacity = 1) {
  const element = elements.get(key)
  if (!element) return
  world.project(camera)
  const shown = world.z < 1 ? opacity : 0
  element.style.transform = `translate(-50%, -50%) translate(${((world.x + 1) / 2) * size.width}px, ${((1 - world.y) / 2) * size.height}px)`
  element.style.opacity = String(shown)
  element.style.visibility = shown < 0.02 ? 'hidden' : 'visible'
}

const attach = (key: string) => (element: HTMLElement | null) => {
  if (!element) return
  elements.set(key, element)
  return () => { elements.delete(key) }
}

export function LabelLayer() {
  const { mode, planets, nearby, hovered, sections, focus, cut } = useStage()
  if (mode === 'galaxy')
    return (
      <div className="labels">
        {nearby.map((id) => planets.find((p) => p.id === id)).map((p) => p && (
          <button key={p.id} ref={attach(`p${p.id}`)} className="star-name" data-hovered={hovered === p.id} onClick={() => setStage({ flyTo: p.id })}>{p.name}</button>
        ))}
      </div>
    )
  const kind = cut ? 'stratum' : 'continent'
  return (
    <div className="labels">
      {/* 같은 기능의 버튼이 화면 목록에 있으므로 탭 순서에서는 뺀다. */}
      {sections.filter((s) => s.kind === kind).map((s, i) => (
        <button key={kind + i} ref={attach(kind + i)} className="marker" aria-pressed={focus?.kind === kind && focus.index === i} tabIndex={-1} onClick={() => pick(kind, i)}>
          {s.title || '제목 없음'}
        </button>
      ))}
    </div>
  )
}
