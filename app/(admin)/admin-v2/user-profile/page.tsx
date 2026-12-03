'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { FormEvent } from 'react'
import AdminPageHeader from '@/components/admin/AdminPageHeader'
import ProfileActivityPanel from '@/components/admin/user-list/ProfileActivityPanel'
import AllUsersTable from '@/components/admin/admins/AllUsersTable'
import UserLogs from '@/components/admin/user-list/UserLogs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { findAdminUserProfile, getAdminUserDataset } from '@/lib/api/users'
import { getErrorMessage } from '@/lib/errors'
import type { AdminUserDatasetPage, AdminUserProfile } from '@/types/user'

const fields = [
  { key: 'id', label: 'ID', inputMode: 'numeric', type: 'text' },
  { key: 'email', label: 'Email', inputMode: 'email', type: 'email' },
  { key: 'uuid', label: 'UUID', inputMode: 'text', type: 'text' },
] as const
const emptyLookup = { id: '', email: '', uuid: '' }

function DatasetRecords({ userId, table }: { userId: number; table: string }) {
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<AdminUserDatasetPage | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getAdminUserDataset(userId, table, page, controller.signal)
      .then((data) => {
        if (!data || !Array.isArray(data.rows)) {
          throw new Error('Сервер повернув некоректні дані.')
        }
        if (!controller.signal.aborted) setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      })
    return () => controller.abort()
  }, [userId, table, page, retry])

  function changePage(nextPage: number) {
    setResult(null)
    setError('')
    setPage(nextPage)
  }

  if (error)
    return (
      <div
        role="alert"
        className="text-destructive flex flex-wrap items-center gap-3"
      >
        {error}
        <Button
          variant="outline"
          onClick={() => {
            setError('')
            setRetry((attempt) => attempt + 1)
          }}
        >
          Повторити
        </Button>
      </div>
    )

  if (!result)
    return (
      <p role="status" className="text-muted-foreground">
        Завантаження даних…
      </p>
    )

  return (
    <>
      {result.rows.length ? (
        <div className="bg-background max-h-[540px] divide-y overflow-auto rounded-xl border break-all">
          {result.rows.map((row, index) => (
            <div key={`${result.page}-${index}`} className="p-4">
              <JsonViewer data={row} />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">У цьому розділі немає записів.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          disabled={page === 1}
          onClick={() => changePage(page - 1)}
        >
          Попередня
        </Button>
        <span className="text-muted-foreground text-sm">
          Сторінка {result.page}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={!result.hasNext}
          onClick={() => changePage(page + 1)}
        >
          Наступна
        </Button>
      </div>
    </>
  )
}

type Period = { from: Date; to: Date }

function linkedPeriod(
  from: string | null,
  to: string | null,
): Period | undefined {
  if (
    !from ||
    !to ||
    from > to ||
    ![from, to].every(
      (s) =>
        /^\d{4}-\d{2}-\d{2}$/.test(s) &&
        Number.isFinite(Date.parse(s)) &&
        new Date(s).toISOString().slice(0, 10) === s,
    )
  )
    return undefined
  return { from: new Date(from + 'T12:00:00'), to: new Date(to + 'T12:00:00') }
}

function ProfileData({
  result,
  period,
}: {
  result: AdminUserProfile
  period?: Period
}) {
  const [table, setTable] = useState('users')
  const { summary, datasets, profile } = result
  const createdAt = new Date(summary.createdAt)

  return (
    <div className="space-y-6">
      <section
        aria-label="Коротка інформація"
        className="bg-card min-w-0 overflow-hidden rounded-2xl border"
      >
        <h2 className="border-b p-5 text-lg font-semibold">
          Коротка інформація
        </h2>
        <AllUsersTable users={[summary]} variant="v2" expandable={false} />
      </section>
      <ProfileActivityPanel userId={summary.id} initialPeriod={period} />
      <section
        aria-label="Дані користувача"
        className="bg-card min-w-0 space-y-4 rounded-2xl border p-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-lg font-semibold">Дані користувача · JSON</h2>
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="profile-dataset">Розділ</Label>
            <Select value={table} onValueChange={setTable}>
              <SelectTrigger id="profile-dataset" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="users">Обліковий запис</SelectItem>
                {datasets.map(({ key, label }) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {table === 'users' ? (
          <div className="bg-background max-h-[540px] overflow-auto rounded-xl border p-4 break-all">
            <JsonViewer data={profile} />
          </div>
        ) : (
          <DatasetRecords key={table} userId={summary.id} table={table} />
        )}
      </section>
      <section className="bg-card min-w-0 rounded-2xl border p-5">
        <UserLogs
          profileId={summary.id}
          userUuid={summary.uuid}
          initialStartDate={period?.from ?? createdAt}
          initialEndDate={period?.to}
        />
      </section>
      <section className="bg-card min-w-0 rounded-2xl border p-5">
        <UserLogs
          userUuid={summary.uuid}
          initialStartDate={createdAt}
          serverUserId={summary.id}
        />
      </section>
    </div>
  )
}

export default function UserProfilePage() {
  const params = useSearchParams()
  const linkedId = params.get('id')
  const [lookup, setLookup] = useState(emptyLookup)
  const [result, setResult] = useState<AdminUserProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const requestRef = useRef<AbortController | null>(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  const loadProfile = useCallback(
    async (criteria: Partial<Record<'id' | 'email' | 'uuid', string>>) => {
      requestRef.current?.abort()
      setResult(null)
      setError('')
      const controller = new AbortController()
      requestRef.current = controller
      setLoading(true)
      try {
        const data = await findAdminUserProfile(criteria, controller.signal)
        if (!data?.summary || !data.profile || !Array.isArray(data.datasets)) {
          throw new Error('Сервер повернув некоректний профіль.')
        }
        if (!controller.signal.aborted) setResult(data)
      } catch (err) {
        if (!controller.signal.aborted) setError(getErrorMessage(err))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    },
    [],
  )
  useEffect(() => {
    if (linkedId && /^\d+$/.test(linkedId)) {
      setLookup({ ...emptyLookup, id: linkedId })
      void loadProfile({ id: linkedId })
    }
  }, [linkedId, loadProfile])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const criteria = Object.entries(lookup).filter(([, value]) => value.trim())
    if (criteria.length !== 1) {
      requestRef.current?.abort()
      setResult(null)
      setLoading(false)
      setError('Заповніть одне поле пошуку.')
      return
    }
    const [field, value] = criteria[0]
    void loadProfile({ [field]: value.trim() })
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader section="Користувачі" title="Профіль користувача" />
      <form className="bg-card rounded-2xl border p-5" onSubmit={search}>
        <div className="flex flex-wrap items-end gap-4">
          {fields.map(({ key, label, inputMode, type }) => (
            <div key={key} className="min-w-40 flex-1 space-y-2">
              <Label htmlFor={`profile-${key}`}>{label}</Label>
              <Input
                id={`profile-${key}`}
                type={type}
                inputMode={inputMode}
                autoComplete="off"
                value={lookup[key]}
                onChange={(event) =>
                  setLookup({ ...lookup, [key]: event.target.value })
                }
              />
            </div>
          ))}
          <Button type="submit" disabled={loading}>
            Шукати
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-destructive mt-3 text-sm">
            {error}
          </p>
        )}
      </form>
      {loading && (
        <p role="status" className="text-muted-foreground">
          Шукаю користувача…
        </p>
      )}
      {result && (
        <ProfileData
          key={[result.summary.id, params.get('from'), params.get('to')].join(
            '/',
          )}
          result={result}
          period={
            String(result.summary.id) === linkedId
              ? linkedPeriod(params.get('from'), params.get('to'))
              : undefined
          }
        />
      )}
    </div>
  )
}
