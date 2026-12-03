'use client'

import { useEffect, useState } from 'react'
import AdminPageHeader from '@/components/admin/AdminPageHeader'
import AdminPeriodFilter from '@/components/admin/AdminPeriodFilter'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Pagination from '@/components/ui/pagination'
import AllUsersTable from '@/components/admin/admins/AllUsersTable'
import NewUsersStatChart from '@/components/admin/user-list/NewUsersStatChart'
import { getNewUsers, getNewUsersDays } from '@/lib/api/users'
import { getErrorMessage } from '@/lib/errors'
import {
  dateInputValue,
  defaultRegistrationPeriod,
} from '@/lib/utils/adminDates'
import type { NewUsersDay, NewUsersPageResult } from '@/types/user'

function formatDay(date: string) {
  return date.split('-').reverse().join('.')
}

function DailyRegistrations({
  date,
  pageSize,
}: {
  date: string
  pageSize: number
}) {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<NewUsersPageResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setResult(null)
    getNewUsers(date, date, page, pageSize, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        if (!data || !Array.isArray(data.users))
          throw new Error('Сервер повернув некоректний список користувачів.')
        if (page > data.pageCount && data.pageCount > 0) {
          setPage(data.pageCount)
          return
        }
        setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [date, page, pageSize, retry])

  return (
    <section
      aria-label="Таблиця нових користувачів"
      className="bg-card min-w-0 overflow-hidden rounded-2xl border"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
        <div>
          <h2 className="text-lg font-semibold">
            Реєстрації за {formatDay(date)}
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            Найновіші спочатку · розкрийте рядок, щоб переглянути профіль і логи
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Записи й чекіни: з аналізом / без аналізу / без ознаки
          </p>
        </div>
        {result && (
          <span className="text-muted-foreground text-sm tabular-nums">
            {result.total === 0 ? 0 : (result.page - 1) * result.limit + 1}–
            {Math.min(result.page * result.limit, result.total)} із{' '}
            {result.total}
          </span>
        )}
      </div>
      {loading ? (
        <p role="status" className="text-muted-foreground p-8 text-center">
          Завантаження користувачів…
        </p>
      ) : error ? (
        <div role="alert" className="text-destructive p-5">
          {error}{' '}
          <Button
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Повторити
          </Button>
        </div>
      ) : result?.users.length ? (
        <AllUsersTable
          key={page}
          users={result.users}
          variant="v2"
          showJourney
        />
      ) : (
        <p className="text-muted-foreground p-8 text-center">
          Цього дня нових реєстрацій немає.
        </p>
      )}
      {result && result.total > 0 && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5">
          <span className="text-muted-foreground text-xs">
            Сторінка {result.page} з {result.pageCount} · по {result.limit}
          </span>
          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            isComponent
            onPress={setPage}
          />
        </div>
      )}
    </section>
  )
}

export default function NewUsersPage() {
  const [initial] = useState(defaultRegistrationPeriod)
  const [from, setFrom] = useState<Date | undefined>(initial.from)
  const [to, setTo] = useState<Date | undefined>(initial.to)
  const [limit, setLimit] = useState('200')
  const [period, setPeriod] = useState(() => ({
    from: dateInputValue(initial.from),
    to: dateInputValue(initial.to),
  }))
  const [pageSize, setPageSize] = useState(200)
  const [selectedDay, setSelectedDay] = useState('')
  const [days, setDays] = useState<NewUsersDay[] | null>(null)
  const [chartLoading, setChartLoading] = useState(true)
  const [chartError, setChartError] = useState('')
  const [formError, setFormError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setChartLoading(true)
    setChartError('')
    setDays(null)
    getNewUsersDays(period.from, period.to, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        if (!data || !Array.isArray(data.days))
          throw new Error('Сервер повернув некоректну статистику.')
        setDays(data.days)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setChartError(getErrorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setChartLoading(false)
      })
    return () => controller.abort()
  }, [period, retry])

  function applyPeriod() {
    const size = Number(limit)
    if (!from || !to || dateInputValue(from) > dateInputValue(to)) {
      setFormError(
        'Вкажіть коректний період: дата від має бути не пізніше дати до.',
      )
      return
    }
    if (!Number.isSafeInteger(size) || size < 1) {
      setFormError('Кількість рядків має бути додатним цілим числом.')
      return
    }
    setFormError('')
    setSelectedDay('')
    setPageSize(size)
    setPeriod({
      from: dateInputValue(from),
      to: dateInputValue(to),
    })
  }

  const totals = days?.reduce(
    (sum, day) => ({
      total: sum.total + day.total,
      withAction: sum.withAction + day.withAction,
      withoutAction: sum.withoutAction + day.withoutAction,
    }),
    { total: 0, withAction: 0, withoutAction: 0 },
  )
  const summary = [
    ['Всі', totals?.total],
    ['З дією', totals?.withAction],
    ['Без дії', totals?.withoutAction],
  ] as const
  return (
    <div className="space-y-6">
      <AdminPageHeader section="Користувачі" title="Нові користувачі" />
      <AdminPeriodFilter
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
        onApply={applyPeriod}
        loading={chartLoading}
        error={formError}
      >
        <div className="space-y-3">
          <Label htmlFor="new-users-limit">На сторінці</Label>
          <Input
            id="new-users-limit"
            className="w-32"
            type="number"
            min={1}
            step={1}
            required
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
          />
        </div>
      </AdminPeriodFilter>
      <section
        aria-label="Статистика нових користувачів"
        className="bg-card min-w-0 rounded-2xl border p-5 sm:p-6"
      >
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Нові користувачі за днями</h2>
            <p className="text-muted-foreground mt-1 text-xs">
              {period.from} — {period.to} · увесь вибраний період
            </p>
          </div>
          <div className="flex gap-8">
            {summary.map(([label, count]) => (
              <div key={label}>
                <p className="text-muted-foreground text-xs">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {count?.toLocaleString('uk-UA') ?? '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
        {chartLoading ? (
          <div
            role="status"
            className="text-muted-foreground flex h-[320px] items-center justify-center"
          >
            Завантаження графіка…
          </div>
        ) : chartError ? (
          <div role="alert" className="text-destructive py-8">
            {chartError}{' '}
            <Button
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Повторити
            </Button>
          </div>
        ) : (
          <>
            <NewUsersStatChart
              data={days ?? []}
              variant="v2"
              height={320}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
            />
            {!!days?.length && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <p className="text-muted-foreground text-sm">
                  Оберіть стовпчик, щоб переглянути реєстрації за день.
                </p>
                <Select value={selectedDay} onValueChange={setSelectedDay}>
                  <SelectTrigger aria-label="Вибрати день для таблиці">
                    <SelectValue placeholder="Оберіть день" />
                  </SelectTrigger>
                  <SelectContent>
                    {[...days].reverse().map(({ date, total }) => (
                      <SelectItem key={date} value={date}>
                        {formatDay(date)} · {total}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {totals?.total === 0 && (
              <p className="text-muted-foreground text-center text-sm">
                За цей період нових користувачів немає.
              </p>
            )}
          </>
        )}
        <p className="text-muted-foreground mt-4 text-xs">
          З дією — користувачі, для яких зафіксовано створення запису, чекіну,
          діалогу або планера. Дія могла відбутися після вибраного періоду.
        </p>
      </section>
      {!chartLoading && !chartError && selectedDay && (
        <DailyRegistrations
          key={selectedDay}
          date={selectedDay}
          pageSize={pageSize}
        />
      )}
    </div>
  )
}
