'use client'

import { useId } from 'react'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { EventCount } from '@/types/user'

export default function EventNameSelect({
  rows,
  value,
  onChange,
}: {
  rows: EventCount[]
  value: string | null
  onChange: (value: string | null) => void
}) {
  const id = useId()
  return (
    <div className="flex max-w-full min-w-0 flex-col gap-3">
      <Label htmlFor={id}>Подія</Label>
      <Select
        value={value === null ? 'all' : 'event:' + value}
        onValueChange={(key) => onChange(key === 'all' ? null : key.slice(6))}
      >
        <SelectTrigger id={id} className="w-80 max-w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Усі події</SelectItem>
          {rows.map((row) => (
            <SelectItem key={row.name} value={'event:' + row.name}>
              {row.name} · {row.count}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
