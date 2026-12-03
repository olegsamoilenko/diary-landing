'use client'

import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { tourCardLabel } from '@/lib/utils/tourCardLabel'
import AdminPeriodFilter from '@/components/admin/AdminPeriodFilter'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/ui/pagination'
import {
  getProfileActivity,
  getProfileDayLogs,
  getProfileLogDetail,
} from '@/lib/api/users'
import { getErrorMessage } from '@/lib/errors'
import {
  adminTimezone,
  dateInputValue,
  defaultRegistrationPeriod,
} from '@/lib/utils/adminDates'
import { actionNames } from '@/lib/utils/userCreationStats'
import type {
  ProfileActivity,
  ProfileActivityDay,
  ProfileLogPage,
} from '@/types/user'

const clock = new Intl.DateTimeFormat('uk-UA', {
  timeZone: adminTimezone,
  timeStyle: 'medium',
})
const time = (iso: string) => clock.format(new Date(iso))
const levelColors: Record<string, string> = {
  info: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  warn: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200',
  error: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
}

function OpeningTimes({ times }: { times: string[] }) {
  const hours = new Map<string, string[]>()
  for (const timestamp of times) {
    const hour = time(timestamp).split(':')[0]
    const group = hours.get(hour)
    if (group) group.push(timestamp)
    else hours.set(hour, [timestamp])
  }
  return (
    <section aria-label="Час відкриттів" className="space-y-2">
      <h4 className="text-sm font-medium">Час відкриттів</h4>
      <dl className="bg-card divide-y rounded-lg border">
        {Array.from(hours, ([hour, values]) => (
          <div
            key={hour}
            className="grid grid-cols-[3.5rem_1fr] items-baseline gap-2 px-3 py-2"
          >
            <dt className="text-muted-foreground text-xs font-medium tabular-nums">
              {hour}:00
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {values.map((iso, i) => (
                <time
                  key={`${iso}-${i}`}
                  dateTime={iso}
                  className="bg-muted rounded px-2 py-1 font-mono text-xs"
                >
                  {time(iso)}
                </time>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function LogDetail({
  userId,
  date,
  logId,
}: {
  userId: number
  date: string
  logId: string
}) {
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    getProfileLogDetail(userId, date, logId, controller.signal)
      .then((data) => {
        if (!data || data.id !== logId)
          throw new Error('Не вдалося прочитати деталі події.')
        if (!controller.signal.aborted) setDetail(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
    return () => controller.abort()
  }, [userId, date, logId, retry])
  return (
    <div className="bg-muted/30 border-t p-3">
      {error ? (
        <div role="alert">
          {error}{' '}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRetry((n) => n + 1)}
          >
            Повторити
          </Button>
        </div>
      ) : detail ? (
        <pre
          aria-label="Повні дані події"
          className="max-h-96 overflow-auto text-xs break-all whitespace-pre-wrap"
        >
          {JSON.stringify(detail, null, 2)}
        </pre>
      ) : (
        <p role="status">Завантаження деталей…</p>
      )}
    </div>
  )
}

function DayLogs({ userId, date }: { userId: number; date: string }) {
  const [mode, setMode] = useState<'main' | 'all'>('main')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<ProfileLogPage | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setResult(null)
    setError('')
    setExpanded(null)
    getProfileDayLogs(userId, date, mode, page, controller.signal)
      .then((data) => {
        if (!data || !Array.isArray(data.rows))
          throw new Error('Не вдалося прочитати логи.')
        if (controller.signal.aborted) return
        if (
          data.pageCount !== undefined &&
          page > Math.max(1, data.pageCount)
        ) {
          setPage(Math.max(1, data.pageCount))
          return
        }
        setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
    return () => controller.abort()
  }, [userId, date, mode, page, attempt])
  return (
    <div className="mt-3 space-y-2 text-sm">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={mode === 'all'}
          onChange={(e) => {
            setPage(1)
            setMode(e.target.checked ? 'all' : 'main')
          }}
        />{' '}
        Усі події, включно з технічними запитами
      </label>
      {error ? (
        <div role="alert">
          {error}{' '}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Повторити
          </Button>
        </div>
      ) : !result ? (
        <p role="status">Завантаження логів…</p>
      ) : (
        <>
          {result.rows.length ? (
            <ul className="bg-card divide-y overflow-hidden rounded-lg border">
              {result.rows.map((log) => (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded(expanded === log.id ? null : log.id)
                    }
                    aria-expanded={expanded === log.id}
                    className="hover:bg-muted/50 focus-visible:ring-ring flex w-full items-center gap-3 px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-inset"
                  >
                    <time
                      dateTime={log.ts}
                      className="text-muted-foreground font-mono text-xs"
                    >
                      {time(log.ts)}
                    </time>
                    <span className="min-w-0 flex-1 truncate">
                      {tourCardLabel(log.name, log)} {log.name}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {log.source} · {log.kind}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${levelColors[log.level] ?? 'bg-muted text-foreground'}`}
                    >
                      {log.level}
                    </span>
                    <ChevronDown
                      aria-hidden
                      className={`size-4 shrink-0 ${expanded === log.id ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {expanded === log.id && (
                    <LogDetail userId={userId} date={date} logId={log.id} />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>За цим фільтром подій немає.</p>
          )}
          {result.pageCount !== undefined && result.limit && result.total ? (
            <nav
              aria-label="Сторінки логів"
              className="flex flex-wrap items-center justify-between gap-x-3"
            >
              <span className="text-muted-foreground text-xs tabular-nums">
                Події {(page - 1) * result.limit + 1}–
                {(page - 1) * result.limit + result.rows.length} із{' '}
                {result.total}
              </span>
              {result.pageCount > 1 && (
                <Pagination
                  page={page}
                  pageCount={result.pageCount}
                  isComponent
                  onPress={setPage}
                  labels={{ previous: 'Назад', next: 'Далі' }}
                />
              )}
            </nav>
          ) : (
            (page > 1 || result.hasNext) && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Попередня
                </Button>
                Сторінка {page}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!result.hasNext}
                  onClick={() => setPage(page + 1)}
                >
                  Наступна
                </Button>
              </div>
            )
          )}
        </>
      )}
    </div>
  )
}

function ActivityDay({
  day,
  userId,
}: {
  day: ProfileActivityDay
  userId: number
}) {
  const [showLogs, setShowLogs] = useState(false)
  const counts = new Map<string, number>()
  for (const action of day.actions) {
    const name = actionNames[action.type]
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return (
    <details className="group/day border-t">
      <summary className="hover:bg-muted/40 focus-visible:ring-ring grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3 text-sm focus-visible:ring-2 focus-visible:ring-inset sm:grid-cols-[8rem_7rem_1fr_auto] [&::-webkit-details-marker]:hidden">
        <time dateTime={day.date} className="font-semibold tabular-nums">
          {day.date.split('-').reverse().join('.')}
        </time>
        <span className="text-muted-foreground tabular-nums">
          Відкриттів <b className="text-foreground">{day.visitTimes.length}</b>
        </span>
        <span className="text-muted-foreground min-w-0 text-xs">
          {counts.size
            ? Array.from(counts, ([name, n]) => `${name} × ${n}`).join(' · ')
            : 'Без створених дій'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="text-muted-foreground size-4 justify-self-end group-open/day:rotate-180"
        />
      </summary>
      <div className="bg-muted/20 space-y-3 border-t px-5 py-4">
        {day.visitTimes.length > 0 && <OpeningTimes times={day.visitTimes} />}
        {!day.visitTimes.length && (
          <p className="text-muted-foreground text-xs">
            Є активність без зафіксованого відкриття.
          </p>
        )}
        {day.uncertainLegacyCount && (
          <p className="text-muted-foreground text-xs">
            У частини подій збірки 284 немає ID сесії. Відкриттів могло бути
            більше.
          </p>
        )}
        {day.actions.length ? (
          <details className="text-sm">
            <summary className="cursor-pointer">
              Створені дії за часом ({day.actions.length})
            </summary>
            <ul className="mt-2 space-y-1">
              {day.actions.map((a, i) => (
                <li key={i}>
                  <time dateTime={a.at}>{time(a.at)}</time> ·{' '}
                  {actionNames[a.type]}
                  {a.hasAiAnalysis === true && ' · з AI-аналізом'}
                  {a.hasAiAnalysis === false && ' · без AI-аналізу'}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="text-muted-foreground text-sm">
            Створених дій не зафіксовано.
          </p>
        )}
        {day.firstPages.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer">
              Вперше відкриті екрани ({day.firstPages.length})
            </summary>
            <ul>
              {day.firstPages.map((p) => (
                <li key={p.page}>
                  {time(p.at)} · {p.page}
                </li>
              ))}
            </ul>
          </details>
        )}
        {day.logCount > 0 && (
          <>
            {day.eventCounts && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">
                  Події з логів за день ({day.logCount})
                </summary>
                <dl className="bg-card mt-2 max-h-72 divide-y overflow-auto rounded-lg border">
                  {day.eventCounts.map(({ name, count }) => (
                    <div
                      key={name}
                      className="flex items-baseline justify-between gap-3 px-3 py-2"
                    >
                      <dt className="font-mono text-xs break-all">{name}</dt>
                      <dd className="font-medium tabular-nums">{count}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            <Button
              size="sm"
              variant="outline"
              aria-expanded={showLogs}
              onClick={() => setShowLogs(!showLogs)}
            >
              {showLogs ? 'Згорнути логи' : 'Переглянути логи'} · {day.logCount}
            </Button>
            {showLogs && <DayLogs date={day.date} userId={userId} />}
          </>
        )}
      </div>
    </details>
  )
}

export default function ProfileActivityPanel({
  userId,
  initialPeriod,
}: {
  userId: number
  initialPeriod?: { from: Date; to: Date }
}) {
  const [initial] = useState(
    () => initialPeriod ?? defaultRegistrationPeriod(new Date(), 30),
  )
  const [from, setFrom] = useState<Date | undefined>(initial.from)
  const [to, setTo] = useState<Date | undefined>(initial.to)
  const [range, setRange] = useState(() => ({
    from: dateInputValue(initial.from),
    to: dateInputValue(initial.to),
  }))
  const [validation, setValidation] = useState('')
  const [result, setResult] = useState<ProfileActivity | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setResult(null)
    setError('')
    getProfileActivity(userId, range.from, range.to, controller.signal)
      .then((data) => {
        if (!data || !Array.isArray(data.days))
          throw new Error('Не вдалося прочитати історію активності.')
        if (!controller.signal.aborted) setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
    return () => controller.abort()
  }, [userId, range])
  const daysWithVisits =
    result?.days.filter((day) => day.visitTimes.length > 0) ?? []
  const periodDays =
    1 + (Date.parse(range.to) - Date.parse(range.from)) / 86400000
  function apply() {
    if (!from || !to || dateInputValue(from) > dateInputValue(to)) {
      setValidation('Виберіть коректний початок і кінець періоду.')
      return
    }
    setValidation('')
    setRange({ from: dateInputValue(from), to: dateInputValue(to) })
  }
  return (
    <section
      className="bg-card min-w-0 space-y-3 rounded-2xl border py-5"
      aria-label="Активність користувача"
    >
      <h2 className="px-5 text-lg font-semibold">Активність користувача</h2>
      <div className="px-5">
        <AdminPeriodFilter
          from={from}
          to={to}
          onFromChange={setFrom}
          onToChange={setTo}
          onApply={apply}
          loading={!result && !error}
          error={validation || error}
        />
      </div>
      {result ? (
        <>
          <div className="space-y-3 px-5">
            <dl className="bg-muted/35 grid grid-cols-1 divide-y rounded-xl border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                [
                  'Днів із відкриттям',
                  `${daysWithVisits.length} із ${periodDays}`,
                ],
                [
                  'Зафіксовані відкриття',
                  daysWithVisits.reduce((n, d) => n + d.visitTimes.length, 0),
                ],
                [
                  'Створені дії',
                  result.days.reduce((n, d) => n + d.actions.length, 0),
                ],
              ].map(([label, value]) => (
                <div key={label} className="px-4 py-3">
                  <dt className="text-muted-foreground text-xs">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-muted-foreground text-xs">
              Логи зберігаються {result.logRetentionDays} днів. За давніші дати
              можуть бути доступні лише створені дії та перші відвідування
              екранів.
            </p>
          </div>
          {result.days.length ? (
            result.days.map((day) => (
              <ActivityDay key={day.date} day={day} userId={userId} />
            ))
          ) : (
            <p className="px-5 text-sm">
              За цей період активності не зафіксовано.
            </p>
          )}
        </>
      ) : (
        !error && (
          <p role="status" className="px-5 text-sm">
            Завантаження активності…
          </p>
        )
      )}
    </section>
  )
}
