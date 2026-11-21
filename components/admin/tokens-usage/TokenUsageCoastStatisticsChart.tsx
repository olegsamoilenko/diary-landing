'use client'

import { useMemo } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Bar,
} from 'recharts'

type Point = {
  userUuid: string
  userName: string
  userEmail?: string
  inputCredits: number
  outputCredits: number
  webSearchCredits?: number
}
type Props = {
  data: Point[]
  height?: number
}

export default function TokenStatisticsChart({ data, height = 800 }: Props) {
  const chartData = useMemo(
    () =>
      (data ?? []).map((d, i) => {
        const input = d.inputCredits / 100
        const output = d.outputCredits / 100
        const webSearch = (d.webSearchCredits ?? 0) / 100

        return {
          key: `${d.userUuid}-c${i}`,
          // uuid: d.userUuid,
          input: input ?? 0,
          output: output ?? 0,
          webSearch,
          userName: d.userName,
          userEmail: d.userEmail ?? '',
        }
      }),
    [data],
  )

  const maxValue = useMemo(() => {
    return Math.max(
      0,
      ...chartData.flatMap((d) => [d.input, d.output, d.webSearch]),
    )
  }, [chartData])

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={chartData}
          margin={{ top: 8, right: 16, left: 0, bottom: 320 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="key" tickMargin={8} angle={-90} textAnchor="end" />
          <YAxis
            allowDecimals={false}
            domain={[0, Math.ceil(maxValue)]}
            tickCount={6}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="input" fill="#aad8e3" name="Input" />
          <Bar dataKey="output" fill="#83a6ae" name="Output" />
          <Bar dataKey="webSearch" fill="#c5a46d" name="Web search" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

type ChartPoint = {
  uuid: string
  input: number
  output: number
  webSearch: number
  userName: string
  userEmail?: string
}

type CustomTooltipProps = {
  active?: boolean
  label?: string
  payload?: {
    value: number
    dataKey: string
    payload: ChartPoint
  }[]
}

function CustomTooltip({ payload, label, active }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const { userName, userEmail, input, output, webSearch } =
    payload[0]?.payload ?? {}
  if (active) {
    return (
      <div className="custom-tooltip">
        <p>Input tokens: {Math.round(input * 100)} credits</p>
        <p>Output tokens: {Math.round(output * 100)} credits</p>
        <p>Web search: {Math.round(webSearch * 100)} credits</p>
        <p>Total: {Math.round((input + output + webSearch) * 100)} credits</p>
        <p className="intro">{userName}</p>
        <p className="desc">{userEmail ?? ''}</p>
      </div>
    )
  }

  return null
}
