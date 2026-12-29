import { type RefObject, useEffect } from 'react'
import { isCompact, NO_INSET, setStage } from '../store'

export function useTitle(title: string) {
  useEffect(() => { document.title = title }, [title])
}

/** 패널이 차지한 크기를 3D 화면에 알린다. 좁은 화면에서는 아래쪽 시트로 본다. */
export function usePanelInset(ref: RefObject<HTMLElement | null>, side: 'left' | 'right', key: unknown) {
  useEffect(() => {
    const panel = ref.current
    if (!panel) return setStage({ inset: NO_INSET })
    const measure = () => setStage({
      inset: isCompact() ? { ...NO_INSET, bottom: panel.offsetHeight } : { ...NO_INSET, [side]: panel.offsetWidth },
    })
    const observer = new ResizeObserver(measure)
    observer.observe(panel)
    addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      removeEventListener('resize', measure)
      setStage({ inset: NO_INSET })
    }
  }, [ref, side, key])
}
