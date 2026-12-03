import { LogsLevel } from '@/types'

export const getLogs = async (
  startDate: Date | string,
  endDate: Date | string,
  level: LogsLevel,
  userId: number | undefined,
  userUuid: string | undefined,
  searchTerm: string | undefined,
  page: number,
  limit: number,
  profile?: { id: number; event: string | null },
) => {
  try {
    const params = new URLSearchParams()

    const sd = ymdLocal(startDate)
    const ed = ymdLocal(endDate)

    params.set('startDate', sd)
    params.set('endDate', ed)
    params.set('level', String(level))
    params.set('page', String(page))
    params.set('limit', String(limit))
    params.set('userUuid', String(userUuid))
    if (profile) {
      params.set('profileId', String(profile.id))
      if (profile.event !== null) params.set('event', profile.event)
    }
    if (searchTerm) {
      params.set('searchTerm', String(searchTerm))
    }

    if (typeof userId === 'number' && userId > 0) {
      params.set('userId', String(userId))
    }

    const res = await fetch(`/api/logs/get-logs?${params.toString()}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!res.ok) {
      throw new Error('Failed to fetch logs')
    }

    const data = await res.json()
    return data
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error('fetch logs failed:', msg)
    return undefined
  }
}

export const getLogsByUuid = async (
  uuid: string | undefined,
  level: LogsLevel,
  page: number,
  limit: number,
  searchTerm: string,
) => {
  try {
    const res = await fetch(`/api/logs/get-logs-by-uuid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ uuid, level, page, limit, searchTerm }),
    })

    if (!res.ok) {
      throw new Error('Failed to fetch logs')
    }

    const data = await res.json()
    console.log('getLogsByUuid', data)
    return data
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error('fetch getLogsByUuid failed:', msg)
    return undefined
  }
}

export const getServerLogs = async (
  startDate: Date | string,
  endDate: Date | string,
  level: LogsLevel,
  userId: number | undefined,
  userUuid: string | undefined,
  page: number,
  limit: number,
) => {
  try {
    const params = new URLSearchParams()

    const sd = ymdLocal(startDate)
    const ed = ymdLocal(endDate)

    params.set('startDate', sd)
    params.set('endDate', ed)
    params.set('level', String(level))
    params.set('page', String(page))
    params.set('limit', String(limit))
    params.set('userUuid', String(userUuid))

    if (typeof userId === 'number' && userId > 0) {
      params.set('userId', String(userId))
    }

    const res = await fetch(`/api/logs/get-server-logs?${params.toString()}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!res.ok) {
      throw new Error('Failed to fetch logs')
    }

    const data = await res.json()
    console.log('getServerLogs', data)
    return data
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error('fetch logs failed:', msg)
    return undefined
  }
}

function ymdLocal(input: Date | string) {
  const d = new Date(input)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}` // без будь-яких TZ-зсувів
}
