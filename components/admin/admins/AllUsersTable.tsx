import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import React, { useRef, useState } from 'react'
import type { User } from '@/types'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { formatAcquisitionSource } from '@/lib/utils/formatAcquisitionSource'
import UserLogs from '@/components/admin/user-list/UserLogs'
import {
  actionNames,
  plannerCreationColumns,
} from '@/lib/utils/userCreationStats'
import type {
  AdminUserSummary,
  AnalysisCounts,
  ReturningUser,
  ReturningUserAction,
  ReturningUserEvent,
} from '@/types/user'
import { Button } from '@/components/ui/button'
import { ChevronDown } from 'lucide-react'
import AdminUserDetails from '@/components/admin/user-list/AdminUserDetails'
import { formatAdminDate } from '@/lib/utils/adminDates'
import JourneyProgressCell from '@/components/admin/user-list/JourneyProgressCell'
import type { JourneyProgress } from '@/types/user'

type Props = {
  users: ((User | AdminUserSummary | ReturningUser) & {
    journeyProgress?: JourneyProgress
  })[]
  showJourney?: boolean
  variant?: 'classic' | 'v2'
  expandable?: boolean
  activityTimezone?: string
  onSuccessDelete?: () => void
}

const analysisLegend = 'З аналізом / без аналізу / без ознаки'

function VisitActivity({
  user,
  time,
}: {
  user: ReturningUser
  time: Intl.DateTimeFormat
}) {
  const formatTime = (at: string) => time.format(new Date(at))
  const groups: { label: React.ReactNode; actions: ReturningUserEvent[] }[] =
    user.visits.map(({ openedAt, actions }) => ({
      label: (
        <>
          Відкриття о <time dateTime={openedAt}>{formatTime(openedAt)}</time>
        </>
      ),
      actions,
    }))
  if (user.actionsBeforeFirstVisit.length)
    groups.unshift({
      label: 'До першого зафіксованого відкриття',
      actions: user.actionsBeforeFirstVisit,
    })

  return (
    <section className="bg-muted/20 space-y-3 border-b p-5 whitespace-normal">
      <h3 className="text-sm font-semibold">Відкриття та дії за день</h3>
      <p className="text-muted-foreground text-xs">
        Дії згруповано за часом між послідовними відкриттями.
      </p>
      <div className="max-w-2xl space-y-2">
        {groups.map(({ label, actions }, index) => (
          <details
            key={index}
            className="bg-card rounded-lg border px-3 py-2 text-sm"
            open={index === 0}
          >
            <summary className="cursor-pointer font-medium tabular-nums">
              {label}{' '}
              <span className="text-muted-foreground font-normal">
                · Дій {actions.length}
              </span>
            </summary>
            {actions.length ? (
              <ul className="mt-2 space-y-1 pl-4">
                {actions.map(({ type, at, hasAiAnalysis }, actionIndex) => (
                  <li key={actionIndex} className="flex gap-3">
                    <time
                      dateTime={at}
                      className="text-muted-foreground tabular-nums"
                    >
                      {formatTime(at)}
                    </time>
                    <span>{actionNames[type]}</span>
                    {(type === 'entries' || type === 'checkins') && (
                      <span className="text-muted-foreground self-center text-xs">
                        {hasAiAnalysis === true
                          ? 'З AI-аналізом'
                          : hasAiAnalysis === false
                            ? 'Без AI-аналізу'
                            : 'AI-аналіз невідомий'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground mt-2 pl-4">
                Дій не зафіксовано.
              </p>
            )}
          </details>
        ))}
      </div>
    </section>
  )
}

function formatAnalysis(counts: AnalysisCounts | undefined) {
  return counts
    ? `${counts.withAnalysis} / ${counts.withoutAnalysis} / ${counts.unknown}`
    : '— / — / —'
}

export default function AllUsersTable({
  users,
  variant = 'classic',
  expandable = true,
  activityTimezone,
  showJourney = false,
}: Props) {
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null)

  const columnsCount = 17 + plannerCreationColumns.length
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const toggle = (id: number) => {
    setExpandedUserId((prev) => (prev === id ? null : id))
  }

  if (variant === 'v2') {
    const visitTime = activityTimezone
      ? new Intl.DateTimeFormat('uk-UA', {
          timeZone: activityTimezone,
          hour: '2-digit',
          minute: '2-digit',
        })
      : undefined
    const columns = visitTime
      ? [56, 128, 106, 64, 122, 100, 505, 130, 140]
      : [72, 160, 130, 80, 510, 160, 220]
    if (showJourney) columns.splice(columns.length - 2, 0, 200)
    const widths = expandable ? [48, ...columns] : columns
    return (
      <Table
        className={
          visitTime
            ? 'min-w-[1400px] table-fixed'
            : showJourney
              ? 'min-w-[1580px] table-fixed'
              : 'min-w-[1380px] table-fixed'
        }
      >
        <colgroup>
          {widths.map((width, i) => (
            <col key={i} style={{ width }} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="bg-muted/40">
            {[
              ...(expandable ? [''] : []),
              'ID',
              'Name',
              'План',
              'Країна',
              ...(visitTime ? ['Відкриття · Київ', 'Дій за день'] : []),
              visitTime
                ? 'Створення сутностей · за день / усього'
                : 'Створення сутностей',
              ...(showJourney ? ['Онбординг і тур'] : []),
              'Реєстрація · Київ',
              'Джерело',
            ].map((label, i) => (
              <TableHead key={i}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const activity =
              visitTime && 'firstVisitAt' in user ? user : undefined
            const isOpen = expandable && expandedUserId === user.id
            const formatted = formatAcquisitionSource(user.acquisitionMetaJson)
            const source =
              formatted === 'Unknown'
                ? user.acquisitionSource || 'Невідомо'
                : formatted
            const counts: [
              ReturningUserAction,
              string,
              number | string | undefined,
              string?,
            ][][] = [
              [
                [
                  'entries',
                  'Записи',
                  activity
                    ? user.entriesStatsCount
                    : formatAnalysis(user.entriesAnalysis),
                  activity ? undefined : analysisLegend,
                ],
                ['dialogs', 'Діалоги записів', user.dialogsStatsCount],
                [
                  'checkins',
                  'Чекіни',
                  activity
                    ? user.checkinsStatsCount
                    : formatAnalysis(user.checkinsAnalysis),
                  activity ? undefined : analysisLegend,
                ],
                [
                  'checkinDialogs',
                  'Діалоги чекінів',
                  user.checkinDialogsStatsCount,
                ],
              ],
              [
                ['goal', 'Цілі', user.plannerCreatedCounts?.goal],
                ['event', 'Події', user.plannerCreatedCounts?.event],
                ['task', 'Завдання', user.plannerCreatedCounts?.task],
                [
                  'reminder',
                  'Нагадування',
                  user.plannerCreatedCounts?.reminder,
                ],
              ],
              [
                ['habit', 'Звички', user.plannerCreatedCounts?.habit],
                ['checklist', 'Чеклісти', user.plannerCreatedCounts?.checklist],
                ['note', 'Нотатки', user.plannerCreatedCounts?.note],
              ],
            ]
            return (
              <React.Fragment key={user.id}>
                <TableRow
                  data-state={isOpen ? 'selected' : undefined}
                  className={
                    expandable ? 'cursor-pointer align-top' : 'align-top'
                  }
                  onClick={expandable ? () => toggle(user.id) : undefined}
                >
                  {expandable && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Деталі користувача ${user.id}`}
                        aria-expanded={isOpen}
                        aria-controls={
                          isOpen ? `user-details-${user.id}` : undefined
                        }
                        onClick={(event) => {
                          event.stopPropagation()
                          toggle(user.id)
                        }}
                      >
                        <ChevronDown
                          className={`size-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </Button>
                    </TableCell>
                  )}
                  <TableCell className="pt-4 tabular-nums">{user.id}</TableCell>
                  <TableCell className="pt-4 font-medium break-words whitespace-normal">
                    {user.name || 'Без імені'}
                  </TableCell>
                  <TableCell className="pt-4 break-words whitespace-normal">
                    <span className="bg-accent text-accent-foreground inline-block rounded-lg px-2 py-1 text-xs">
                      {user.plan?.name || 'Без підписки'}
                    </span>
                  </TableCell>
                  <TableCell className="pt-4">
                    {user.regionCode || '—'}
                  </TableCell>
                  {visitTime && (
                    <>
                      <TableCell className="pt-4 tabular-nums">
                        {activity ? (
                          <div>
                            <time dateTime={activity.firstVisitAt}>
                              {visitTime.format(
                                new Date(activity.firstVisitAt),
                              )}
                            </time>
                            <p className="text-muted-foreground mt-1 text-xs">
                              Відкриттів {activity.visits.length}
                            </p>
                          </div>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="pt-4 font-semibold tabular-nums">
                        {activity?.eventCount ?? '—'}
                      </TableCell>
                    </>
                  )}
                  <TableCell>
                    <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-x-5 py-1">
                      {counts.map((group, index) => (
                        <div key={index} className="space-y-1.5">
                          {group.map(([key, label, count, hint]) => (
                            <div key={key} title={hint} className="text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">
                                  {label}
                                </span>
                                <span
                                  className="font-medium whitespace-nowrap tabular-nums"
                                  aria-label={
                                    activity
                                      ? `${label}. За день ${activity.counts[key] ?? 0}, усього ${count ?? 'невідомо'}.`
                                      : hint
                                        ? `${label}: ${count}. ${hint}`
                                        : undefined
                                  }
                                >
                                  {activity && (
                                    <>
                                      <span className="font-semibold">
                                        {activity.counts[key] ?? 0}
                                      </span>
                                      <span className="text-muted-foreground">
                                        {' '}
                                        /{' '}
                                      </span>
                                    </>
                                  )}
                                  {count ?? '—'}
                                </span>
                              </div>
                              {activity &&
                                (key === 'entries' || key === 'checkins') && (
                                  <dl className="text-muted-foreground mt-1 space-y-0.5 pl-2 tabular-nums">
                                    <div className="flex justify-between gap-1">
                                      <dt>За день</dt>
                                      <dd>
                                        {formatAnalysis(
                                          activity.dayAnalysis?.[key],
                                        )}
                                      </dd>
                                    </div>
                                    <div className="flex justify-between gap-1">
                                      <dt>Усього</dt>
                                      <dd>
                                        {formatAnalysis(
                                          key === 'entries'
                                            ? user.entriesAnalysis
                                            : user.checkinsAnalysis,
                                        )}
                                      </dd>
                                    </div>
                                  </dl>
                                )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </TableCell>
                  {showJourney && (
                    <TableCell className="pt-4">
                      <JourneyProgressCell progress={user.journeyProgress} />
                    </TableCell>
                  )}
                  <TableCell className="pt-4 whitespace-normal tabular-nums">
                    {formatAdminDate(user.createdAt)}
                  </TableCell>
                  <TableCell className="pt-4">
                    <div
                      className="line-clamp-3 max-w-[196px] overflow-hidden text-xs break-all whitespace-pre-line"
                      title={source}
                    >
                      {source}
                    </div>
                  </TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow>
                    <TableCell colSpan={widths.length} className="p-0">
                      {activity && visitTime && (
                        <VisitActivity user={activity} time={visitTime} />
                      )}
                      <AdminUserDetails user={user} />
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            )
          })}
        </TableBody>
      </Table>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Uuid</TableHead>
          <TableHead>Id</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Country</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Start</TableHead>
          <TableHead>Expiry</TableHead>
          <TableHead>Without Subs</TableHead>
          <TableHead>Entries</TableHead>
          <TableHead>Entry dialogs</TableHead>
          <TableHead>Checkins</TableHead>
          <TableHead>Checkin dialogs</TableHead>
          {plannerCreationColumns.map(({ type, label }) => (
            <TableHead key={type}>{label}</TableHead>
          ))}
          <TableHead>Created At</TableHead>
          <TableHead>Last active</TableHead>
          <TableHead>Source</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {(users as User[])?.map((raw) => {
          const isOpen = expandedUserId === raw.id

          return (
            <React.Fragment key={raw.id}>
              <TableRow
                onClick={() => toggle(raw.id)}
                className="hover:bg-muted/50 cursor-pointer"
              >
                <TableCell>{raw.uuid}</TableCell>
                <TableCell>{raw.id}</TableCell>
                <TableCell>{raw.name}</TableCell>
                <TableCell>{raw.email}</TableCell>
                <TableCell>{raw.regionCode}</TableCell>
                <TableCell>{raw.plan?.name ?? '-'}</TableCell>
                <TableCell>{raw.plan?.planStatus ?? '-'}</TableCell>
                <TableCell>
                  {raw.plan?.startTime
                    ? new Date(raw.plan.startTime).toLocaleString()
                    : '-'}
                </TableCell>
                <TableCell>
                  {raw.plan?.expiryTime
                    ? new Date(raw.plan.expiryTime).toLocaleString()
                    : '-'}
                </TableCell>
                <TableCell>{!!raw?.usesWithoutSubscription}</TableCell>
                <TableCell>{raw?.entriesStatsCount ?? 0}</TableCell>
                <TableCell>{raw?.dialogsStatsCount ?? 0}</TableCell>
                <TableCell>{raw?.checkinsStatsCount ?? 0}</TableCell>
                <TableCell>{raw?.checkinDialogsStatsCount ?? 0}</TableCell>
                {plannerCreationColumns.map(({ type }) => (
                  <TableCell key={type}>
                    {raw.plannerCreatedCounts?.[type] ?? '—'}
                  </TableCell>
                ))}
                <TableCell>
                  {new Date(raw?.createdAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  {new Date(raw?.lastActiveAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  <div className="break-words whitespace-pre-line">
                    {formatAcquisitionSource(raw?.acquisitionMetaJson)}
                  </div>
                </TableCell>
              </TableRow>

              {isOpen && (
                <TableRow>
                  <TableCell colSpan={3} className="p-0">
                    <div className="bg-muted/20 border-t p-4">
                      <div className="mb-2 text-sm font-medium">
                        User details
                      </div>
                      <div className="bg-background max-h-[1020px] overflow-auto rounded-md border p-3">
                        <JsonViewer data={raw} />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell colSpan={columnsCount - 3} className="p-0">
                    <div className="bg-muted/20 border-t p-4">
                      <div className="mb-2 text-sm font-medium">
                        User details
                      </div>

                      <div
                        ref={scrollRef}
                        className="bg-background max-h-[1020px] overflow-auto rounded-md border p-3"
                      >
                        <UserLogs
                          userUuid={raw.uuid}
                          scrollContainerRef={scrollRef}
                        />
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </React.Fragment>
          )
        })}
      </TableBody>
    </Table>
  )
}
