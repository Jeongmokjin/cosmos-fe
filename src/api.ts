import type { Appearance, Planet, PlanetSummary, Section } from './planet/types'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function request<T>(path: string, options: { method?: string; body?: unknown; token?: string; signal?: AbortSignal } = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method,
      signal: options.signal,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(0, '서버에 연결할 수 없습니다. 네트워크를 확인해 주세요.')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null)
    throw new ApiError(response.status, data?.detail ?? '서버가 응답하지 않습니다. 잠시 뒤에 다시 시도해 주세요.')
  return data as T
}

const at = (name: string) => `/planets/${encodeURIComponent(name)}`
export type Draft = { tagline: string; appearance: Appearance; sections: Section[] }

export async function listPlanets(signal: AbortSignal): Promise<PlanetSummary[]> {
  const all: PlanetSummary[] = []
  let cursor: number | null = 0
  // 한 화면에 그릴 상한. 이보다 많아지면 보이는 구역만 불러오는 방식이 필요하다.
  while (cursor !== null && all.length < 3000) {
    const page: { items: PlanetSummary[]; next_cursor: number | null } = await request(`/planets?limit=500&cursor=${cursor}`, { signal })
    all.push(...page.items)
    cursor = page.next_cursor
  }
  return all
}
export const readPlanet = (name: string, signal?: AbortSignal) => request<Planet>(at(name), { signal })
export const checkName = (name: string, signal: AbortSignal) =>
  request<{ available: boolean; reason: string | null }>(`/names/${encodeURIComponent(name)}`, { signal })
export const createPlanet = (body: Draft & { name: string; password: string }) =>
  request<{ planet: Planet; token: string }>('/planets', { method: 'POST', body })
export const updatePlanet = (name: string, body: Draft, token: string) => request<Planet>(at(name), { method: 'PUT', body, token })
export const deletePlanet = (name: string, token: string) => request<void>(at(name), { method: 'DELETE', token })
export const unlockPlanet = (name: string, password: string) =>
  request<{ token: string }>(`${at(name)}/unlock`, { method: 'POST', body: { password } })

const tokenKey = (id: number) => `cosmos:token:${id}`
export const editToken = {
  get: (id: number) => sessionStorage.getItem(tokenKey(id)),
  set: (id: number, token: string) => sessionStorage.setItem(tokenKey(id), token),
  clear: (id: number) => sessionStorage.removeItem(tokenKey(id)),
}
