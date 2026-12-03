import type { JourneyEvent, JourneyProgress } from '@/types/user'
import { tourCardLabel } from '@/lib/utils/tourCardLabel'

const actions: Record<string, string> = {
  viewed: 'переглянуто',
  continued: 'натиснуто «Далі»',
  back: 'натиснуто «Назад»',
  completed: 'завершено',
  skipped: 'пропущено',
  started: 'розпочато',
  ended: 'закрито достроково',
}

const cards: Record<string, string> = {
  invitation: 'Запрошення',
  create_button: 'Кнопка створення',
  today_overview: 'Сьогодні',
  today_feed_settings: 'Налаштування стрічки',
  today_date_picker: 'Вибір дати',
  entries_tag_filter: 'Фільтр за тегами',
  calendar_view_mode: 'Вигляд календаря',
  calendar_date_grid: 'Дати в календарі',
  calendar_settings: 'Налаштування календаря',
  tabs_settings: 'Налаштування вкладок',
  planner_goal_option: 'Цілі',
  planner_task_option: 'Завдання',
  planner_habit_option: 'Звички',
  planner_linked_entries: 'Пов’язані записи',
  metrics_charts: 'Графіки метрик',
  metrics_settings: 'Налаштування метрик',
  conversations_overview: 'Діалоги',
  entry_analysis: 'Аналіз запису',
  community_overview: 'Спільнота',
  community_welcome: 'Вітання у спільноті',
  media_overview: 'Медіа',
  settings_theme: 'Тема',
  settings_font: 'Шрифт',
  settings_time_format: 'Формат часу',
  settings_help: 'Довідка',
  settings_support: 'Підтримка',
}

function describe(event: JourneyEvent) {
  const story = /^onboarding_story_([1-4])_(\w+)$/.exec(event.name)
  if (story) return `Крок ${story[1]} із 4 · ${actions[story[2]] ?? story[2]}`
  const viewed = /^app_tour_(.+)_viewed$/.exec(event.name)
  const step = viewed?.[1] ?? event.step
  const action = viewed ? 'viewed' : event.name.replace(/^app_tour_/, '')
  return [
    tourCardLabel(event.name, event),
    step && (cards[step] ?? step),
    actions[action] ?? action,
  ]
    .filter(Boolean)
    .join(' · ')
}

export default function JourneyProgressCell({
  progress,
}: {
  progress?: JourneyProgress
}) {
  return (
    <dl className="space-y-2 text-xs whitespace-normal">
      {(['onboarding', 'tour'] as const).map((flow) => {
        const event = progress?.[flow]
        return (
          <div key={flow}>
            <dt className="text-muted-foreground">
              {flow === 'tour' ? 'Тур' : 'Онбординг'}
            </dt>
            <dd title={event?.name} className="break-words">
              {event
                ? describe(event)
                : progress
                  ? 'Немає події в логах'
                  : 'Дані недоступні'}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
