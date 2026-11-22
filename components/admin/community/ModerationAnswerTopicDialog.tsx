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
import React, { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createComment, getSystemUsers } from '@/lib/api/community'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { User } from '@/types'

async function loadReplyAuthors(): Promise<User[]> {
  const users = await getSystemUsers()
  if (!Array.isArray(users))
    throw new Error('Не вдалося завантажити системних авторів.')
  return users.filter(
    (user: User) =>
      Number.isSafeInteger(user?.id) &&
      user.id > 0 &&
      user.forumPublicProfile?.userId === user.id &&
      user.forumPublicProfile.isForumEnabled &&
      !user.forumPublicProfile.isBanned,
  )
}

export default function ModerationAnswerTopicDialog({
  id,
  adminId,
  lang,
  parentCommentId,
  replyToCommentId,
  onSuccessAddAnswerComment,
}: {
  id: string
  adminId: number
  lang?: string
  parentCommentId?: string
  replyToCommentId?: string
  onSuccessAddAnswerComment?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [answerText, setAnswerText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [authorKey, setAuthorKey] = useState('')
  const [sending, setSending] = useState(false)
  const [authors, setAuthors] = useState<User[] | null>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    loadReplyAuthors()
      .then((users) => {
        if (active) setAuthors(users)
      })
      .catch(() => {
        if (active) {
          setAuthors([])
          setError(
            'Не вдалося завантажити системних авторів. Відкрийте форму ще раз.',
          )
        }
      })
    return () => {
      active = false
    }
  }, [open])

  const handleAnswerTopic = async () => {
    if (!answerText.trim() || !authorKey || sending) return
    setError(null)
    setSending(true)
    try {
      const currentAuthors = await loadReplyAuthors()
      const author = currentAuthors.find(
        (user) => String(user.id) === authorKey,
      )
      if (!author) {
        setAuthors(currentAuthors)
        setAuthorKey('')
        setError('Список профілів змінився. Оберіть автора ще раз.')
        return
      }
      const saved = await createComment(id, {
        content: answerText,
        adminId,
        userId: author.id,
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
    } catch {
      setError('Не вдалося надіслати відповідь. Текст залишився у формі.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (sending) return
        if (next) {
          setAuthors(null)
          setAuthorKey('')
          setError(null)
        }
        setOpen(next)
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
              disabled={sending || !authors?.length}
              onValueChange={(key) => {
                setAuthorKey(key)
                setError(null)
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue
                  placeholder={
                    authors === null
                      ? 'Завантажуємо авторів…'
                      : 'Оберіть автора'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {authors?.map((user) => (
                  <SelectItem key={user.id} value={String(user.id)}>
                    {user.forumPublicProfile.username ||
                      user.forumPublicProfile.displayName ||
                      user.name}{' '}
                    · #{user.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {authors?.length === 0 && !error && (
              <p>Немає активних системних профілів спільноти.</p>
            )}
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
