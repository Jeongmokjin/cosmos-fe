export const NAME_MAX = 20
const PATTERN = /^[가-힣A-Za-z0-9]+(?:-[가-힣A-Za-z0-9]+)*$/

/** 입력 중 바로 알려 주기 위한 검사. 예약어와 중복 여부는 서버가 최종 판단한다. */
export function nameProblem(raw: string): string | null {
  const name = raw.normalize('NFC').trim()
  if (!name) return '행성 이름을 입력해 주세요.'
  if (name.length > NAME_MAX) return `행성 이름은 ${NAME_MAX}자까지 쓸 수 있습니다.`
  if (!PATTERN.test(name)) return '한글, 영문, 숫자와 단어 사이의 하이픈(-)만 쓸 수 있습니다.'
  return null
}

export const siteOrigin = (import.meta.env.VITE_SITE_ORIGIN || globalThis.location?.origin || '').replace(/\/$/, '')

export const planetPath = (name: string) => `/${encodeURIComponent(name)}`
/** 화면에는 읽히는 주소를, 복사할 때는 어디서나 링크로 인식되는 인코딩된 주소를 쓴다. */
export const shownHost = siteOrigin.replace(/^https?:\/\//, '')
export const shownAddress = (name: string) => `${shownHost}/${name}`
export const shareUrl = (name: string) => siteOrigin + planetPath(name)
