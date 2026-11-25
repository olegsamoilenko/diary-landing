'use client'

import { useEffect, useState } from 'react'
import AdminPageHeader from '@/components/admin/AdminPageHeader'
import AdminPeriodFilter from '@/components/admin/AdminPeriodFilter'
import AllUsersTable from '@/components/admin/admins/AllUsersTable'
import SimpleBarChart from '@/components/admin/users/SimpleBarChart'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getReturningUsersDays,
  getReturningUsersForDay,
  type ReturningUsersDay,
} from '@/lib/api/users'
import { getErrorMessage } from '@/lib/errors'
import {
  dateInputValue,
  defaultRegistrationPeriod,
} from '@/lib/utils/adminDates'
import type { ReturningUsersDayResult, ReturningUsersSort } from '@/types/user'

function formatDay(date: string) {
  return date.split('-').reverse().join('.')
}

function DailyVisitors({ date }: { date: string }) {
  const [sort, setSort] = useState<ReturningUsersSort>('visit')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<ReturningUsersDayResult | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setResult(null)
    setError('')
    getReturningUsersForDay(date, sort, page, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        if (!Array.isArray(data?.users))
          throw new Error('Не вдалося прочитати список користувачів.')
        if (page > data.pageCount) {
          setPage(data.pageCount)
          return
        }
        setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
    return () => controller.abort()
  }, [date, sort, page, retry])

  return (
    <section
      aria-labelledby="daily-visitors-title"
      className="bg-card min-w-0 overflow-hidden rounded-2xl border shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
        <div>
          <h2 id="daily-visitors-title" className="text-lg font-semibold">
            Користувачі за {formatDay(date)}
          </h2>
          {result && (
            <p className="mt-1 flex flex-wrap gap-x-4 text-sm tabular-nums">
              <span>
                Користувачів{' '}
                <strong>{result.total.toLocaleString('uk-UA')}</strong>
              </span>
              <span>
                Відкриттів{' '}
                <strong>{result.totalVisits.toLocaleString('uk-UA')}</strong>
              </span>
            </p>
          )}
          <p className="text-muted-foreground mt-1 text-sm">
            У таблиці час першого відкриття за Києвом. Розкрийте рядок, щоб
            побачити дії після кожного відкриття.
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Розбивка для записів і чекінів · з AI-аналізом / без AI-аналізу /
            невідомо
          </p>
          {result?.hasUnidentifiedLegacyVisits && (
            <p className="text-muted-foreground mt-1 text-xs">
              У частини запусків версії 284 бракує ідентифікатора сесії, тому
              відкриттів могло бути більше.
            </p>
          )}
        </div>
        <Select
          value={sort}
          onValueChange={(value: ReturningUsersSort) => {
            setSort(value)
            setPage(1)
          }}
        >
          <SelectTrigger aria-label="Сортування користувачів">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="visit">За часом відкриття</SelectItem>
            <SelectItem value="events">За кількістю дій</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error ? (
        <div className="flex flex-wrap items-center gap-3 p-5">
          <p role="alert" className="text-destructive">
            {error}
          </p>
          <Button
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Повторити
          </Button>
        </div>
      ) : !result ? (
        <p role="status" className="text-muted-foreground p-5">
          Завантаження користувачів…
        </p>
      ) : result.users.length ? (
        <>
          <AllUsersTable
            users={result.users}
            variant="v2"
            activityTimezone={result.timezone}
          />
          {result.pageCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5">
              <span className="text-muted-foreground text-xs">
                Сторінка {result.page} з {result.pageCount}
              </span>
              <Pagination
                page={result.page}
                pageCount={result.pageCount}
                isComponent
                onPress={setPage}
              />
            </div>
          )}
        </>
      ) : (
        <p className="text-muted-foreground p-5">
          Цього дня повернень не зафіксовано.
        </p>
      )}
    </section>
  )
}

export default function UsersActivityPage() {
  const [initial] = useState(defaultRegistrationPeriod)
  const [from, setFrom] = useState<Date | undefined>(initial.from)
  const [to, setTo] = useState<Date | undefined>(initial.to)
  const [period, setPeriod] = useState(() => ({
    from: dateInputValue(initial.from),
    to: dateInputValue(initial.to),
  }))
  const [days, setDays] = useState<ReturningUsersDay[]>([])
  const [selectedDay, setSelectedDay] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getReturningUsersDays(period.from, period.to, controller.signal)
      .then((result) => {
        if (!Array.isArray(result?.days))
          throw new Error('Не вдалося прочитати статистику.')
        if (!controller.signal.aborted) setDays(result.days)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [period])

  function applyPeriod() {
    if (!from || !to || dateInputValue(from) > dateInputValue(to)) {
      setFormError('Вкажіть обидві дати. Дата «Від» має бути не пізніше «До».')
      return
    }
    setFormError('')
    setSelectedDay('')
    setPeriod({ from: dateInputValue(from), to: dateInputValue(to) })
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader section="Користувачі" title="Активність користувачів" />
      <AdminPeriodFilter
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
        onApply={applyPeriod}
        loading={loading}
        error={formError}
      />
      <section className="bg-card min-w-0 overflow-hidden rounded-2xl border shadow-sm">
        <div className="border-b p-5">
          <h2 className="text-lg font-semibold">Повернення за днями</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Рахуємо зафіксовані відкриття після дня реєстрації, один раз на
            користувача за день. Оберіть день на графіку, щоб переглянути
            користувачів. Доступні останні 30 днів.
          </p>
        </div>
        {loading ? (
          <p role="status" className="text-muted-foreground p-5">
            Завантаження статистики…
          </p>
        ) : error ? (
          <p role="alert" className="text-destructive p-5">
            {error}
          </p>
        ) : (
          <div className="px-3 pt-5 pb-4 sm:px-5">
            <SimpleBarChart
              variant="v2"
              barName="Користувачів"
              ariaLabel="Кількість користувачів, які повернулися, за кожен день"
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              formatTick={(date) =>
                date.slice(5).split('-').reverse().join('.')
              }
              data={[...days].reverse().map(({ date, count }) => ({
                date,
                count,
                label: formatDay(date),
              }))}
            />
            <Select value={selectedDay} onValueChange={setSelectedDay}>
              <SelectTrigger aria-label="Вибрати день для таблиці">
                <SelectValue placeholder="Оберіть день" />
              </SelectTrigger>
              <SelectContent>
                {days.map(({ date, count }) => (
                  <SelectItem key={date} value={date}>
                    {formatDay(date)} · {count.toLocaleString('uk-UA')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </section>
      {!loading && !error && selectedDay && (
        <DailyVisitors key={selectedDay} date={selectedDay} />
      )}
    </div>
  )
}
