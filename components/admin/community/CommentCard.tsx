import { Comment, ForumContentStatus } from '@/types'
import {
  forumContentStatusLabel,
  userRoleOptions,
} from '@/lib/constants/community'
import ModerationRemoveCommentDialog from '@/components/admin/community/ModerationRemoveCommentDialog'
import ModerationRestoreCommentDialog from '@/components/admin/community/ModerationRestoreCommentDialog'
import { restoreComment } from '@/lib/api/moderation'
import React, { useState } from 'react'
import { JsonViewer } from '@/components/ui/JsonViewer'
import ModerationAnswerTopicDialog from '@/components/admin/community/ModerationAnswerTopicDialog'
import ModerationEditCommentDialog from '@/components/admin/community/ModerationEditCommentDialog'

type Props = {
  readOnly?: boolean
  comment: Comment
  adminId: number
  onSuccessRemoveComment: () => void
  onSuccessRestoreComment: () => void
  onSuccessAddAnswerComment?: () => void
  onSuccessEditComment?: () => void
}

function commentAuthorLabel({ authorProfile, author }: Comment) {
  return (
    authorProfile?.username?.trim() ||
    author?.forumPublicProfile?.username?.trim() ||
    userRoleOptions.find((option) => option.value === author?.role)?.label ||
    'Автор недоступний'
  )
}

function canEditComment({ author }: Comment) {
  const role = author?.role
  return (
    role === 'forum_admin' || role === 'forum_moderator' || role === 'nemory'
  )
}

export default function CommentCard({
  comment,
  adminId,
  onSuccessRemoveComment,
  onSuccessRestoreComment,
  onSuccessAddAnswerComment,
  onSuccessEditComment,
  readOnly = false,
}: Props) {
  const [expandedCommentId, setExpandedCommentId] = useState<string | null>(
    null,
  )
  const [expandedReplyId, setExpandedReplyId] = useState<string | null>(null)
  const handleRestore = async (commentId: string, targetUserId: number) => {
    await restoreComment(commentId, {
      moderationRestoredByAdminId: adminId,
      targetUserId,
    })
  }

  const toggleComment = (id: string) => {
    setExpandedCommentId((prev) => (prev === id ? null : id))
  }

  const toggleReply = (id: string) => {
    setExpandedReplyId((prev) => (prev === id ? null : id))
  }

  const authorId = comment.authorId ?? comment.author?.id
  const isOpenComment = expandedCommentId === comment.id
  return (
    <div
      className="mb-4 flex flex-col gap-2 rounded-2xl border p-4"
      id={`comment-${comment.id}`}
    >
      <div className="flex flex-wrap gap-3">
        <div>{commentAuthorLabel(comment)}</div>
        <div>{authorId}</div>
        <div>{comment.author?.settings?.lang}</div>
        <div>{new Date(comment.createdAt).toLocaleString()}</div>
        <div>{forumContentStatusLabel(comment.status)}</div>
      </div>
      <div>{comment.id}</div>
      <div className="w-full min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {comment.content}
      </div>
      {!readOnly && (
        <div className="mb-2 flex flex-wrap gap-3">
          {authorId != null &&
            comment.status === ForumContentStatus.PUBLISHED && (
              <ModerationRemoveCommentDialog
                id={comment.id}
                adminId={adminId}
                lang={
                  comment.author?.settings?.lang ??
                  comment.authorSettings?.lang ??
                  '—'
                }
                targetUserId={authorId}
                onSuccessRemoveComment={onSuccessRemoveComment}
              />
            )}
          {authorId != null &&
            comment.status === ForumContentStatus.REMOVED_BY_MODERATOR && (
              <ModerationRestoreCommentDialog
                id={comment.id}
                targetUserId={authorId}
                onRestore={async (id: string, targetUserId: number) => {
                  await handleRestore(id, targetUserId)
                  onSuccessRestoreComment()
                }}
              />
            )}
          <ModerationAnswerTopicDialog
            id={comment.topicId}
            adminId={adminId}
            parentCommentId={comment.id}
            onSuccessAddAnswerComment={onSuccessAddAnswerComment}
          />
          {canEditComment(comment) && (
            <ModerationEditCommentDialog
              comment={comment}
              onSuccessEditComment={onSuccessEditComment}
            />
          )}
        </div>
      )}
      <div className="mb-2">
        <button className="underline" onClick={() => toggleComment(comment.id)}>
          Expand
        </button>
      </div>
      {isOpenComment && (
        <div>
          <JsonViewer data={comment} />
        </div>
      )}
      {comment.replies.map((reply) => {
        const replyAuthorId = reply.authorId ?? reply.author?.id
        const isOpenReply = expandedReplyId === reply.id
        return (
          <div
            key={reply.id}
            className="ml-4 flex flex-col gap-2 rounded-2xl border p-4"
            id={`comment-${reply.id}`}
          >
            <div className="flex flex-wrap gap-3">
              <div>{commentAuthorLabel(reply)}</div>
              <div>{replyAuthorId}</div>
              <div>{new Date(reply.createdAt).toLocaleString()}</div>
              <div>{forumContentStatusLabel(reply.status)}</div>
            </div>
            <div>{reply.id}</div>
            {reply.replyToComment && (
              <div
                className={
                  'border- ml-4 flex flex-col gap-2 rounded-2xl border border-gray-300 p-4'
                }
              >
                <div className="flex flex-wrap gap-3 text-gray-500">
                  <div>Reply to</div>
                  <div>{commentAuthorLabel(reply.replyToComment)}</div>
                </div>
                <div className="w-full min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {reply.replyToComment.content}
                </div>
              </div>
            )}
            <div className="w-full min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap">
              {reply.content}
            </div>
            {!readOnly && (
              <div className="mb-2 flex flex-wrap gap-3">
                {replyAuthorId != null &&
                  reply.status === ForumContentStatus.PUBLISHED && (
                    <ModerationRemoveCommentDialog
                      id={reply.id}
                      targetUserId={replyAuthorId}
                      lang={
                        reply.author?.settings?.lang ??
                        reply.authorSettings?.lang ??
                        '—'
                      }
                      adminId={adminId}
                      onSuccessRemoveComment={onSuccessRemoveComment}
                    />
                  )}
                {replyAuthorId != null &&
                  reply.status === ForumContentStatus.REMOVED_BY_MODERATOR && (
                    <ModerationRestoreCommentDialog
                      id={reply.id}
                      targetUserId={replyAuthorId}
                      onRestore={async (id: string, targetUserId: number) => {
                        await handleRestore(id, targetUserId)
                        onSuccessRestoreComment()
                      }}
                    />
                  )}
                <ModerationAnswerTopicDialog
                  id={comment.topicId}
                  adminId={adminId}
                  parentCommentId={comment.id}
                  replyToCommentId={reply.id}
                  onSuccessAddAnswerComment={onSuccessAddAnswerComment}
                />
                {canEditComment(reply) && (
                  <ModerationEditCommentDialog
                    comment={reply}
                    onSuccessEditComment={onSuccessEditComment}
                  />
                )}
              </div>
            )}
            <div className="mb-2">
              <button
                className="underline"
                onClick={() => toggleReply(reply.id)}
              >
                Expand
              </button>
            </div>
            {isOpenReply && (
              <div>
                <JsonViewer data={reply} />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
