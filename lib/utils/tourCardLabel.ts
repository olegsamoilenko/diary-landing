// Frozen fallback for app builds that emitted only the step name. New cards
// carry their own number and total in the event, including inserted steps.
const legacyCardNumbers = new Map<string, string>([
  ['invitation', '0'],
  ['create_button', '1'],
  ['entry_analysis', '2'],
  ['today_overview', '3'],
  ['today_feed_settings', '4'],
  ['entries_tag_filter', '5'],
  ['calendar_view_mode', '6'],
  ['calendar_date_grid', '7'],
  ['calendar_settings', '8'],
  ['tabs_settings', '9'],
  ['planner_goal_option', '10'],
  ['planner_task_option', '11'],
  ['planner_habit_option', '12'],
  ['planner_linked_entries', '13'],
  ['metrics_charts', '14'],
  ['metrics_settings', '15'],
  ['conversations_overview', '16'],
  ['community_overview', '17'],
  ['community_welcome', '18'],
  ['media_overview', '19'],
  ['settings_theme', '20'],
  ['settings_font', '21'],
  ['settings_time_format', '22'],
  ['settings_help', '23'],
  ['settings_support', '24'],
])

export function tourCardLabel(
  name: string,
  data?: { step?: unknown; cardNumber?: unknown; cardTotal?: unknown } | null,
) {
  if (!name.startsWith('app_tour_')) return ''
  const step = /^app_tour_(.+)_viewed$/.exec(name)?.[1] ?? data?.step
  const stored = data?.cardNumber
  if (typeof stored === 'string' && /^\d{1,4}(?:\.\d{1,4})*$/.test(stored)) {
    const total = data?.cardTotal
    return stored === '0' ||
      typeof total !== 'number' ||
      !Number.isSafeInteger(total) ||
      total <= 0
      ? `№${stored}`
      : `№${stored} із ${total}`
  }
  const number =
    typeof step === 'string' ? legacyCardNumbers.get(step) : undefined
  if (number === undefined) return ''
  return number === '0' ? '№0' : `№${number} із 24`
}
