import { Platforms } from './platforms'
import { AuthorProfile, Plan, Settings } from '@/types'

type BufferLike = { type: 'Buffer'; data: number[] }

type PlatformStr = Platforms

export type PlannerCreatedCounts = Record<
  'goal' | 'habit' | 'checklist' | 'task' | 'event' | 'reminder' | 'note',
  number
>

export type User = {
  id: number
  uuid: string

  name: string | null
  email: string | null
  role: UserRole

  platform: PlatformStr
  regionCode: string | null
  usesWithoutSubscription: boolean

  dekVersion: number | null
  dekEncrypted: BufferLike | null
  acquisitionMetaJson: string | null
  acquisitionSource?: string | null

  emailVerified: boolean
  emailVerificationCode: string | null
  newEmail: string | null
  newEmailVerificationCode: string | null
  phoneVerificationCode: string | null
  deleteAccountVerificationCode: string | null
  passwordResetCode: string | null
  passwordChangeToken: string | null

  oauthProvider: string | null
  oauthProviderId: string | null

  isLogged: boolean
  isRegistered: boolean
  inactivityWarnedAt: string | null
  scheduledDeletionAt: string | null
  forumPublicProfile: AuthorProfile

  hash: string
  password: string | null

  createdAt: string
  updatedAt: string
  lastActiveAt: string
  plans?: Plan[]
  plan?: Plan | null
  settings: Settings

  entriesStats?: {
    id: number
    createdAt: string
  }[]
  dialogsStats?: {
    id: number
    createdAt: string
  }[]
  checkinsStats?: {
    id: number
    createdAt: string
  }[]
  checkinDialogsStats?: {
    id: number
    createdAt: string
  }[]
  goalsStats?: {
    id: number
    createdAt: string
  }[]

  entriesStatsCount?: number
  dialogsStatsCount?: number
  forumCommentsStats?: number
  forumTopicsStats?: number
  checkinDialogsStatsCount?: number
  checkinsStatsCount?: number
  entriesAnalysis?: AnalysisCounts
  checkinsAnalysis?: AnalysisCounts
  plannerCreatedCounts?: PlannerCreatedCounts
  goalsStatsCount?: number
}

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  TESTER = 'tester',

  NEMORY = 'nemory',
  FORUM_ADMIN = 'forum_admin',
  FORUM_MODERATOR = 'forum_moderator',
}

export type GetAllUsersResp = {
  users: User[]
  total: number
  page: number
  pageCount: number
  limit: number
}

export type AdminUserSummary = Pick<
  User,
  | 'id'
  | 'uuid'
  | 'name'
  | 'email'
  | 'regionCode'
  | 'createdAt'
  | 'lastActiveAt'
  | 'usesWithoutSubscription'
  | 'acquisitionMetaJson'
  | 'acquisitionSource'
  | 'plan'
  | 'entriesStatsCount'
  | 'dialogsStatsCount'
  | 'checkinsStatsCount'
  | 'entriesAnalysis'
  | 'checkinsAnalysis'
  | 'checkinDialogsStatsCount'
  | 'plannerCreatedCounts'
  | 'goalsStatsCount'
>

export type AnalysisCounts = {
  withAnalysis: number
  withoutAnalysis: number
  unknown: number
}

type TourCardFields = { cardNumber?: string | null; cardTotal?: number | null }
export type JourneyEvent = {
  name: string
  step: string | null
} & TourCardFields
export type JourneyProgress = { onboarding?: JourneyEvent; tour?: JourneyEvent }

export type NewUsersPageResult = Omit<GetAllUsersResp, 'users'> & {
  users: (AdminUserSummary & { journeyProgress?: JourneyProgress })[]
}

export type ReturningUserAction =
  | 'entries'
  | 'dialogs'
  | 'checkins'
  | 'checkinDialogs'
  | keyof PlannerCreatedCounts

export type ReturningUserEvent = {
  type: ReturningUserAction
  at: string
  hasAiAnalysis: boolean | null
}

export type ReturningUser = AdminUserSummary & {
  firstVisitAt: string
  eventCount: number
  counts: Partial<Record<ReturningUserAction, number>>
  dayAnalysis: Record<'entries' | 'checkins', AnalysisCounts>
  visits: { openedAt: string; actions: ReturningUserEvent[] }[]
  actionsBeforeFirstVisit: ReturningUserEvent[]
}

export type ReturningUsersSort = 'visit' | 'events'

export type EventCount = { name: string; count: number }
export type EventStats = {
  rows: (EventCount & { users: number })[]
  logRetentionDays: number
}
export type EventRanking = {
  rows: { id: number; count: number; days: number }[]
  total: number
  pageCount: number
}

export type ProfileActivityDay = {
  date: string
  visitTimes: string[]
  uncertainLegacyCount: boolean
  actions: ReturningUserEvent[]
  firstPages: { page: string; at: string }[]
  logCount: number
  eventCounts?: EventCount[]
}

export type ProfileActivity = {
  days: ProfileActivityDay[]
  logRetentionDays: number
}
export type ProfileLogPage = {
  total?: number
  limit?: number
  pageCount?: number
  rows: (TourCardFields & {
    step?: string | null
    id: string
    ts: string
    name: string
    level: string
    kind: string
    source: string
  })[]
  hasNext: boolean
}

export type ReturningUsersDayResult = Omit<GetAllUsersResp, 'users'> & {
  users: ReturningUser[]
  timezone: string
  totalVisits: number
  hasUnidentifiedLegacyVisits: boolean
}

export type AdminUserProfile = {
  summary: AdminUserSummary
  profile: Record<string, unknown>
  datasets: { key: string; label: string }[]
}

export type AdminUserDatasetPage = {
  rows: Record<string, unknown>[]
  page: number
  hasNext: boolean
}
export type NewUsersDay = {
  date: string
  total: number
  withAction: number
  withoutAction: number
}

export type AdminUserOverview = {
  total: number
  trial: number
  purchasedCredits: number
  active: number
  subscribed: number
  subscriptions: { basePlanId: string; name: string; count: number }[]
  activePeriod: { from: string; to: string; days: number; timezone: string }
  calculatedAt: string
}

export type SortBy = 'dialog' | 'entry' | 'createdAt' | 'lastActiveAt'
export type HasPlan = 'true' | 'false' | 'All'
