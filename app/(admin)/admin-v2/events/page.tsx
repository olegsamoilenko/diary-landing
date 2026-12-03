'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AdminPageHeader from '@/components/admin/AdminPageHeader'
import AdminPeriodFilter from '@/components/admin/AdminPeriodFilter'
import EventNameSelect from '@/components/admin/EventNameSelect'
import Pagination from '@/components/ui/pagination'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api/apiFetch'
import { getErrorMessage } from '@/lib/errors'
import {
  dateInputValue,
  defaultRegistrationPeriod,
} from '@/lib/utils/adminDates'
import type { EventRanking, EventStats } from '@/types/user'

function useEventReport<T>(url: string) {
  const [result, setResult] = useState<{
    url: string
    data?: T
    error?: string
  }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    apiFetch<T>(url, {
      signal: controller.signal,
      cache: 'no-store',
      toastOnError: false,
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ url, data })
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setResult({ url, error: getErrorMessage(err) })
      })
    return () => controller.abort()
  }, [url, attempt])
  return {
    ...(result?.url === url ? result : undefined),
    retry: () => {
      setResult(undefined)
      setAttempt((n) => n + 1)
    },
  }
}

function ReportStatus({ error, retry }: { error?: string; retry: () => void }) {
  return error ? (
    <div role="alert" className="text-destructive flex items-center gap-3">
      {error}
      <Button variant="outline" onClick={retry}>
        Повторити
      </Button>
    </div>
  ) : (
    <p role="status" className="text-muted-foreground">
      Завантаження…
    </p>
  )
}

function EventUsers({
  from,
  to,
  event,
}: {
  from: string
  to: string
  event: string | null
}) {
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ from, to, page: String(page) })
  if (event !== null) params.set('event', event)
  const report = useEventReport<EventRanking>(
    '/api/users/admin-profile/events/users?' + params,
  )
  return (
    <section className="bg-card space-y-4 rounded-2xl border p-5">
      <h2 className="text-lg font-semibold">
        Користувачі за кількістю спрацювань
      </h2>
      {report.data ? (
        <>
          {report.data.rows.length ? (
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th>Профіль</th>
                  <th className="text-right">Спрацювань</th>
                  <th className="text-right">Днів із подією</th>
                </tr>
              </thead>
              <tbody>
                {report.data.rows.map((row) => (
                  <tr key={row.id} className="border-t">
                    <td className="py-2">
                      <Link
                        className="text-primary underline"
                        href={
                          '/admin-v2/user-profile?' +
                          new URLSearchParams({ id: String(row.id), from, to })
                        }
                      >
                        ID {row.id}
                      </Link>
                    </td>
                    <td className="text-right tabular-nums">{row.count}</td>
                    <td className="text-right tabular-nums">{row.days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>За цим фільтром користувачів не знайдено.</p>
          )}
          {report.data.pageCount > 1 && (
            <Pagination
              page={page}
              pageCount={report.data.pageCount}
              isComponent
              onPress={setPage}
              labels={{ previous: 'Назад', next: 'Далі' }}
            />
          )}
        </>
      ) : (
        <ReportStatus {...report} />
      )}
    </section>
  )
}

function PeriodReport({ from, to }: { from: string; to: string }) {
  const [event, setEvent] = useState<string | null>(null)
  const report = useEventReport<EventStats>(
    '/api/users/admin-profile/events?' + new URLSearchParams({ from, to }),
  )
  if (!report.data) return <ReportStatus {...report} />
  const { rows, logRetentionDays } = report.data
  const visible =
    event === null ? rows : rows.filter((row) => row.name === event)
  return (
    <>
      <section className="bg-card min-w-0 space-y-4 rounded-2xl border p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-lg font-semibold">Події за період</h2>
          {rows.length > 0 && (
            <EventNameSelect rows={rows} value={event} onChange={setEvent} />
          )}
        </div>
        <p className="text-muted-foreground text-sm">
          Спрацювання включають усі записи в логах. Користувачі — унікальні
          визначені облікові записи. Логи зберігаються {logRetentionDays} днів.
        </p>
        {rows.length ? (
          <div className="max-h-[28rem] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-card text-muted-foreground sticky top-0">
                <tr>
                  <th className="py-2">Подія</th>
                  <th className="px-2 text-right">Користувачів</th>
                  <th className="text-right">Спрацювань</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.name} className="border-t">
                    <td className="py-2 pr-3 font-mono text-xs break-all">
                      {row.name}
                    </td>
                    <td className="px-2 text-right tabular-nums">
                      {row.users}
                    </td>
                    <td className="text-right tabular-nums">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>За вибраний період у логах немає подій.</p>
        )}
      </section>
      {rows.length > 0 && (
        <EventUsers
          key={JSON.stringify(event)}
          from={from}
          to={to}
          event={event}
        />
      )}
    </>
  )
}

export default function EventsPage() {
  const [initial] = useState(() => defaultRegistrationPeriod(new Date(), 7))
  const [from, setFrom] = useState<Date | undefined>(initial.from)
  const [to, setTo] = useState<Date | undefined>(initial.to)
  const [range, setRange] = useState({
    from: dateInputValue(initial.from),
    to: dateInputValue(initial.to),
  })
  const [error, setError] = useState('')
  function apply() {
    if (!from || !to || dateInputValue(from) > dateInputValue(to)) {
      setError('Виберіть коректний період.')
      return
    }
    setError('')
    setRange({ from: dateInputValue(from), to: dateInputValue(to) })
  }
  return (
    <div className="space-y-6">
      <AdminPageHeader section="Користувачі" title="Статистика подій" />
      <AdminPeriodFilter
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
        onApply={apply}
        loading={false}
        error={error}
      />
      <PeriodReport key={range.from + range.to} {...range} />
    </div>
  )
}
