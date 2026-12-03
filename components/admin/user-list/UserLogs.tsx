'use client'

import { RefObject, useEffect, useState } from 'react'
import { DatePicker } from '@/components/ui/DatePicker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { logsLevelOptions } from '@/lib/constants/logs'
import { Log, LogsLevel, ServerLog } from '@/types'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { getLogs, getServerLogs } from '@/lib/api/logs'
import { getErrorMessage } from '@/lib/errors'
import AllLogsTable from '@/components/admin/logs/AllLogsTable'
import ServerLogsTable from '@/components/admin/logs/ServerLogsTable'
import Pagination from '@/components/ui/pagination'
import EventNameSelect from '@/components/admin/EventNameSelect'
import type { EventCount } from '@/types/user'

function defaultStart() {
  const date = new Date()
  date.setDate(date.getDate() - 7)
  date.setHours(0, 0, 0, 0)
  return date
}
function defaultEnd() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(0, 0, 0, 0)
  return date
}

export default function UserLogs({
  userUuid,
  scrollContainerRef,
  initialStartDate,
  initialEndDate,
  profileId,
  serverUserId,
}: {
  userUuid: string
  scrollContainerRef?: RefObject<HTMLDivElement | null>
  initialStartDate?: Date
  initialEndDate?: Date
  profileId?: number
  serverUserId?: number
}) {
  const [startDate, setStartDate] = useState<Date | undefined>(
    () => initialStartDate ?? defaultStart(),
  )
  const [endDate, setEndDate] = useState<Date | undefined>(
    () => initialEndDate ?? defaultEnd(),
  )
  const [eventName, setEventName] = useState<string | null>(null)
  const [eventCounts, setEventCounts] = useState<EventCount[]>([])
  const [level, setLevel] = useState<LogsLevel>(LogsLevel.ALL)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(() => ({
    startDate,
    endDate,
    level,
    search,
  }))
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [logs, setLogs] = useState<{
    records:
      | { source: 'client'; logs: Log[] }
      | { source: 'server'; logs: ServerLog[] }
    page: number
    pageCount: number
  } | null>(null)
  const inputSuffix = `${userUuid}-${serverUserId ? 'server' : 'client'}`

  useEffect(() => {
    let current = true
    setLoading(true)
    setError('')
    setLogs(null)
    if (!filters.startDate || !filters.endDate) {
      setLoading(false)
      return
    }
    const load = serverUserId
      ? getServerLogs(
          filters.startDate,
          filters.endDate,
          filters.level,
          serverUserId,
          undefined,
          page,
          50,
        ).then(
          (result) =>
            result && {
              ...result,
              records: { source: 'server' as const, logs: result.logs },
            },
        )
      : getLogs(
          filters.startDate,
          filters.endDate,
          filters.level,
          undefined,
          userUuid,
          filters.search,
          page,
          50,
          profileId ? { id: profileId, event: eventName } : undefined,
        ).then(
          (result) =>
            result && {
              ...result,
              records: { source: 'client' as const, logs: result.logs },
            },
        )
    load
      .then((result) => {
        if (!current) return
        if (!result || !Array.isArray(result.logs))
          throw new Error('Не вдалося завантажити логи.')
        if (profileId) setEventCounts(result.eventCounts ?? [])
        setLogs(result)
      })
      .catch((err) => {
        if (current) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => {
      current = false
    }
  }, [userUuid, serverUserId, profileId, eventName, page, filters, attempt])

  return (
    <div className="min-w-0">
      <h3 className="mb-4 text-lg font-semibold">
        {serverUserId ? 'Серверні HTTP-логи' : 'Логи користувача'}
      </h3>
      <form
        className="mb-5 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (!startDate || !endDate || startDate > endDate) {
            setError('Вкажіть коректний період логів.')
            return
          }
          setPage(1)
          if (
            startDate.getTime() !== filters.startDate?.getTime() ||
            endDate.getTime() !== filters.endDate?.getTime()
          ) {
            setEventName(null)
            setEventCounts([])
          }
          setFilters({ startDate, endDate, level, search })
        }}
      >
        <DatePicker
          label="Від"
          placeholder="Від"
          date={startDate}
          setDateAction={setStartDate}
        />
        <DatePicker
          label="До"
          placeholder="До"
          date={endDate}
          setDateAction={setEndDate}
        />
        <div className="flex flex-col gap-3">
          <Label htmlFor={`log-level-${inputSuffix}`}>Рівень</Label>
          <Select
            value={level}
            onValueChange={(value) => setLevel(value as LogsLevel)}
          >
            <SelectTrigger id={`log-level-${inputSuffix}`} className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {logsLevelOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!serverUserId && (
          <div className="flex flex-col gap-3">
            <Label htmlFor={`log-search-${inputSuffix}`}>Пошук</Label>
            <Input
              id={`log-search-${inputSuffix}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        )}
        <Button type="submit" disabled={loading}>
          Показати
        </Button>
      </form>
      {profileId && (
        <div className="mb-4">
          <EventNameSelect
            rows={eventCounts}
            value={eventName}
            onChange={(value) => {
              setEventName(value)
              setPage(1)
            }}
          />
        </div>
      )}
      {loading && (
        <p role="status" className="text-muted-foreground py-4">
          Завантаження логів…
        </p>
      )}
      {error && (
        <div role="alert" className="text-destructive py-4">
          {error}{' '}
          <Button
            variant="outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Повторити
          </Button>
        </div>
      )}
      {!loading && logs && (
        <>
          {logs.records.logs.length ? (
            <div className="max-h-[600px] overflow-auto">
              {logs.records.source === 'server' ? (
                <ServerLogsTable logs={logs.records.logs} />
              ) : (
                <AllLogsTable logs={logs.records.logs} />
              )}
            </div>
          ) : (
            <p className="text-muted-foreground py-4">
              Логів за цей період немає.
            </p>
          )}
          <Pagination
            page={logs.page || 1}
            pageCount={Math.max(1, logs.pageCount)}
            isComponent
            onPress={(next) => {
              setPage(next)
              scrollContainerRef?.current?.scrollTo({
                top: 0,
                behavior: 'smooth',
              })
            }}
          />
        </>
      )}
    </div>
  )
}
