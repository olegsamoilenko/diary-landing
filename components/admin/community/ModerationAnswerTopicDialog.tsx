import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import React, { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createComment, getUserByRole } from '@/lib/api/community'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { User } from '@/types'
import { userRoleOptions } from '@/lib/constants/community'

export async function resolveReplyAuthorId(key: string, users: User[]) {
  const role = userRoleOptions.find((option) => option.value === key)?.value
  let author: Pick<User, 'id' | 'role'> | null | undefined
  if (role) {
    const matches = users.filter((user) => user.role === role)
    if (matches.length > 1) return null
    author = matches[0] ?? (await getUserByRole(role))
  } else {
    author = users.find((user) => String(user.id) === key)
  }
  if (
    !author ||
    !Number.isSafeInteger(author.id) ||
    author.id <= 0 ||
    (role && author.role !== role)
  )
    return null
  return author.id
}

export default function ModerationAnswerTopicDialog({
  id,
  adminId,
  lang,
  parentCommentId,
  replyToCommentId,
  onSuccessAddAnswerComment,
  systemUsers,
}: {
  id: string
  adminId: number
  lang?: string
  parentCommentId?: string
  replyToCommentId?: string
  onSuccessAddAnswerComment?: () => void
  systemUsers: User[]
}) {
  const [open, setOpen] = useState(false)
  const [answerText, setAnswerText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [authorKey, setAuthorKey] = useState('')
  const [sending, setSending] = useState(false)

  // Named system profiles can also be used as authors. When several profiles
  // share a role, keep them individually selectable.
  const roleOptions = userRoleOptions.filter(
    (option) =>
      systemUsers.filter((user) => user.role === option.value).length <= 1,
  )
  const extraAuthors = systemUsers.filter(
    (user) => !roleOptions.some((option) => option.value === user.role),
  )

  const handleAnswerTopic = async () => {
    if (!answerText.trim() || !authorKey || sending) return
    setError(null)
    setSending(true)
    try {
      const userId = await resolveReplyAuthorId(authorKey, systemUsers)
      if (userId == null) {
        setError('Не вдалося знайти вибраного автора. Спробуйте ще раз.')
        return
      }
      const saved = await createComment(id, {
        content: answerText,
        adminId,
        userId,
        parentCommentId,
        replyToCommentId,
      })
      if (!saved) {
        setError('Не вдалося надіслати відповідь. Текст залишився у формі.')
        return
      }
      setOpen(false)
      setAnswerText('')
      setAuthorKey('')
      onSuccessAddAnswerComment?.()
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!sending) setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="cursor-pointer">
          <span>Відповісти</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px]">
        <div className="grid max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto]">
          <DialogHeader className="mb-4">
            <DialogTitle>Add comment</DialogTitle>
            <DialogDescription></DialogDescription>
          </DialogHeader>
          <div className="mb-4 items-end">
            <div className="mb-2">Автор відповіді</div>
            <Select
              value={authorKey}
              disabled={sending}
              onValueChange={(key) => {
                setAuthorKey(key)
                setError(null)
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Оберіть автора" />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
                {extraAuthors.map((user) => (
                  <SelectItem key={user.id} value={String(user.id)}>
                    {[
                      userRoleOptions.find(
                        (option) => option.value === user.role,
                      )?.label,
                      user.forumPublicProfile?.username ||
                        user.name ||
                        String(user.id),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="mb-4 items-end">
            <Label htmlFor="email" className="mb-2">
              Content. Lang: {lang}
            </Label>
            <Textarea
              id="content"
              value={answerText}
              disabled={sending}
              onChange={(e) => {
                setAnswerText(e.target.value)
                setError(null)
              }}
              placeholder="Content"
            />
          </div>
          {error && <p className="text-red-500">{error}</p>}
          <div className="overflow-y-auto pr-2">
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button
                type="button"
                disabled={sending || !answerText.trim() || !authorKey}
                onClick={handleAnswerTopic}
              >
                {sending ? 'Надсилання…' : 'Надіслати'}
              </Button>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
