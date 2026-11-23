import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createRequire } from 'node:module'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const require = createRequire(import.meta.url)
function load(path, overrides = {}, globals = {}) {
  const exports = {}
  const code = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText
  runInNewContext(code, {
    exports,
    URLSearchParams,
    require: (name) => {
      if (name in overrides) return { __esModule: true, ...overrides[name] }
      if (name.startsWith('@/components/admin/community/')) {
        return {
          __esModule: true,
          default: (props) =>
            React.createElement('span', {
              'data-action': name.split('/').pop(),
              'data-target': props.id,
            }),
        }
      }
      if (name.startsWith('@/')) return {}
      return require(name)
    },
    console: { log() {}, error() {} },
    ...globals,
  })
  return exports
}
const tag = (name) =>
  function TestElement({ children, ...props }) {
    return React.createElement(name, props, children)
  }
const Button = ({ asChild, children, variant, size, ...props }) =>
  asChild
    ? React.cloneElement(children, props)
    : React.createElement('button', props, children)
const ui = {
  '@/components/ui/table': Object.fromEntries(
    Object.entries({
      Table: 'table',
      TableHead: 'th',
      TableHeader: 'thead',
      TableRow: 'tr',
      TableBody: 'tbody',
      TableCell: 'td',
    }).map(([name, element]) => [name, tag(element)]),
  ),
  '@/components/ui/button': { Button },
  '@/types': {
    ForumContentStatus: {
      PUBLISHED: 'published',
      REMOVED_BY_MODERATOR: 'removed_by_moderator',
    },
  },
}
const forumConstants = load('../lib/constants/community.ts', {
  '@/types': {
    ...load('../types/community.ts'),
    ...load('../types/moderation.ts'),
    ...load('../types/user.ts'),
  },
})
ui['@/lib/constants/community'] = forumConstants
ui['@/types'].ForumContentStatus.REMOVED_BY_AUTHOR = 'removed_by_author'
const CommunityTable = load(
  '../components/admin/community/CommunityTable.tsx',
  ui,
).default
test('reply sends the selected live forum profile ID and rejects a profile replaced while typing', async () => {
  const profile = (id, username) => ({
    id,
    role: 'forum_admin',
    forumPublicProfile: {
      userId: id,
      username,
      isForumEnabled: true,
      isBanned: false,
    },
  })
  let accounts = [
    profile(4522, 'Admin'),
    profile(4523, 'Second admin'),
    { id: 17, role: 'forum_admin', forumPublicProfile: null },
  ]
  const sent = []
  const state = []
  let cursor, effect, lastOpen
  const component = (props) => props.children
  const stubs = (names) =>
    Object.fromEntries(names.split(' ').map((key) => [key, component]))
  const { default: Reply } = load(
    '../components/admin/community/ModerationAnswerTopicDialog.tsx',
    {
      react: {
        default: React,
        useState(initial) {
          const i = cursor++
          if (!(i in state)) state[i] = initial
          return [
            state[i],
            (value) => {
              state[i] = value
            },
          ]
        },
        useEffect(fn, [open]) {
          if (open !== lastOpen) effect = fn
          lastOpen = open
        },
      },
      ...ui,
      '@/components/ui/dialog': stubs(
        'Dialog DialogClose DialogContent DialogDescription DialogFooter DialogHeader DialogTitle DialogTrigger',
      ),
      '@/components/ui/select': stubs(
        'Select SelectContent SelectItem SelectTrigger SelectValue',
      ),
      '@/components/ui/label': { Label: tag('label') },
      '@/components/ui/textarea': { Textarea: tag('textarea') },
      '@/lib/api/community': {
        getSystemUsers: async () => accounts,
        createComment: async (id, body) => {
          sent.push({ id, ...body })
          return { id: 'saved' }
        },
      },
    },
  )
  function render() {
    cursor = 0
    effect = undefined
    const root = Reply({
      id: 'topic',
      adminId: 8,
      parentCommentId: 'parent',
      replyToCommentId: 'nested',
    })
    effect?.()
    const nodes = []
    function visit(node) {
      if (!React.isValidElement(node)) return
      nodes.push(node.props)
      React.Children.forEach(node.props.children, visit)
    }
    visit(root)
    return nodes
  }
  const tick = () => new Promise((resolve) => setImmediate(resolve))
  render()[0].onOpenChange(true)
  render()
  await tick()
  let nodes = render()
  assert.deepEqual(
    nodes.filter((n) => n.value && !n.onValueChange).map((n) => n.value),
    ['4522', '4523'],
  )
  nodes.find((n) => n.onValueChange).onValueChange('4522')
  nodes
    .find((n) => n.id === 'content')
    .onChange({ target: { value: 'Відповідь' } })
  accounts = [profile(4600, 'Admin')]
  await render()
    .find((n) => n.type === 'button')
    .onClick()
  assert.equal(sent.length, 0)
  nodes = render()
  assert.equal(nodes.find((n) => n.id === 'content').value, 'Відповідь')
  nodes.find((n) => n.onValueChange).onValueChange('4600')
  await render()
    .find((n) => n.type === 'button')
    .onClick()
  assert.deepEqual(sent, [
    {
      id: 'topic',
      userId: 4600,
      adminId: 8,
      content: 'Відповідь',
      parentCommentId: 'parent',
      replyToCommentId: 'nested',
    },
  ])
})
const CommentCard = load('../components/admin/community/CommentCard.tsx', {
  ...ui,
  '@/lib/constants/community': forumConstants,
}).default
test('discussion shows public names or the saved forum role for comments, replies and quoted authors', () => {
  const base = { createdAt: '2026-01-01', replies: [], topicId: 'topic' }
  const authored = (id, role) => ({ ...base, id, author: { id: 17, role } })
  const html = renderToStaticMarkup(
    React.createElement(CommentCard, {
      adminId: 2,
      systemUsers: [],
      comment: {
        ...authored('root', 'forum_moderator'),
        replies: [
          {
            ...authored('reply', 'forum_admin'),
            authorProfile: { username: ' ' },
            replyToComment: authored('quoted', 'nemory'),
          },
          {
            ...authored('named', 'forum_admin'),
            authorProfile: { username: 'Public nickname' },
          },
          { ...base, id: 'orphan', author: null, authorId: null },
        ],
      },
    }),
  )
  for (const label of [
    'Модератор',
    'Адмін',
    'Неморі',
    'Public nickname',
    'Автор недоступний',
  ])
    assert.equal(html.split('>' + label + '<').length - 1, 1)
})
for (const level of ['root', 'reply']) {
  test(`a missing ${level} author retains the discussion and only valid actions`, () => {
    const member = { id: 11, role: 'forum_moderator' }
    const base = {
      topicId: 'topic',
      createdAt: '2026-01-01',
      status: 'published',
      replies: [],
    }
    const make = (id) => ({
      ...base,
      id,
      content: 'Content-' + id,
      author: id === level ? null : member,
      authorId: id === level ? null : member.id,
    })
    const html = renderToStaticMarkup(
      React.createElement(CommentCard, {
        comment: { ...make('root'), replies: [make('reply')] },
        systemUsers: [],
        adminId: 3,
      }),
    )
    assert.ok(html.includes('Content-root') && html.includes('Content-reply'))
    assert.equal(
      (html.match(/data-action="ModerationEditCommentDialog"/g) ?? []).length,
      1,
    )
    assert.equal(
      (html.match(/data-action="ModerationAnswerTopicDialog"/g) ?? []).length,
      2,
    )
    assert.ok(
      !html.includes(
        `data-action="ModerationRemoveCommentDialog" data-target="${level}"`,
      ),
    )
    assert.equal(
      (html.match(/data-action="ModerationRemoveCommentDialog"/g) ?? []).length,
      1,
    )
  })
}
const topic = {
  id: 'synthetic-topic-id',
  authorId: 7,
  author: { name: 'Test author' },
  category: { title: 'Habits' },
  title: 'Test topic',
  lang: 'uk',
  isSystem: true,
  commentsCount: 2,
  viewsCount: 3,
  likesCount: 1,
  visibility: 'public',
}
for (const variant of ['classic', 'v2']) {
  test(`${variant}: author-deleted topics remain identifiable and read-only`, () => {
    const html = renderToStaticMarkup(
      React.createElement(CommunityTable, {
        variant,
        topics: [
          {
            ...topic,
            status: 'removed_by_author',
            deletedAt: '2026-11-23T09:06:22Z',
          },
        ],
        systemUsers: [],
        adminId: 5,
      }),
    )
    assert.match(html, /Test topic/)
    assert.match(html, /Видалено автором/)
    assert.doesNotMatch(html, /data-action=/)
  })
  test(`${variant}: a system topic with a missing author relation keeps the topic list usable`, () => {
    const EditSystemTopicDialog = load(
      '../components/admin/community/EditSystemTopicDialog.tsx',
      {
        ...ui,
        '@/components/ui/dialog': {
          Dialog: ({ children }) => React.Children.toArray(children)[0],
          DialogTrigger: ({ children }) => children,
        },
        '@/lib/constants/community': {
          topicTypeOptions: [],
          topicCategoryOptions: [],
        },
      },
    ).default
    const Table = load('../components/admin/community/CommunityTable.tsx', {
      ...ui,
      '@/components/admin/community/EditSystemTopicDialog': {
        default: EditSystemTopicDialog,
      },
    }).default
    const rows = [null, 7].map((authorId, i) => ({
      ...topic,
      id: 'row-' + i,
      title: 'Topic ' + i,
      status: 'published',
      author: null,
      authorId,
      translations: [],
    }))
    const html = renderToStaticMarkup(
      React.createElement(Table, {
        variant,
        topics: rows,
        systemUsers: [],
        adminId: 5,
      }),
    )
    assert.ok(html.includes('Topic 0') && html.includes('Topic 1'))
    assert.ok(html.includes('у теми немає автора'))
    assert.equal((html.match(/>Редагувати</g) ?? []).length, 1)
    assert.equal(
      (html.match(/data-action="ModerationRemoveTopicDialog"/g) ?? []).length,
      1,
    )
  })
  test(`${variant}: published topic retains edit, removal and delete actions`, () => {
    const html = renderToStaticMarkup(
      React.createElement(CommunityTable, {
        variant,
        topics: [{ ...topic, status: 'published' }],
        systemUsers: [],
        adminId: 5,
      }),
    )
    for (const name of [
      'EditSystemTopicDialog',
      'ModerationRemoveTopicDialog',
      'ModerationDeleteTopicDialog',
    ])
      assert.ok(html.includes(`data-action="${name}"`))
    assert.ok(!html.includes('data-action="ModerationRestoreTopicDialog"'))
    assert.ok(html.includes('Test topic'))
    assert.ok(html.includes('Test author'))
  })
  test(`${variant}: removed topic offers restore, never removal`, () => {
    const html = renderToStaticMarkup(
      React.createElement(CommunityTable, {
        variant,
        topics: [{ ...topic, isSystem: false, status: 'removed_by_moderator' }],
        systemUsers: [],
        adminId: 5,
      }),
    )
    assert.ok(html.includes('data-action="ModerationRestoreTopicDialog"'))
    assert.ok(!html.includes('data-action="ModerationRemoveTopicDialog"'))
    assert.ok(!html.includes('data-action="EditSystemTopicDialog"'))
  })
}
test('URL pagination has no clickable page 0 or next page outside results', () => {
  const Pagination = load('../components/ui/pagination.tsx', {
    ...ui,
    'next/link': { default: tag('a') },
    'next/navigation': {
      usePathname: () => '/admin-v2/community',
      useSearchParams: () => new URLSearchParams(),
    },
  }).default
  const single = renderToStaticMarkup(
    React.createElement(Pagination, { page: 1, pageCount: 1 }),
  )
  assert.ok(!single.includes('page=0'))
  assert.ok(!single.includes('page=2'))
  assert.equal((single.match(/disabled=""/g) ?? []).length, 2)
  const middle = renderToStaticMarkup(
    React.createElement(Pagination, { page: 2, pageCount: 3 }),
  )
  assert.ok(middle.includes('/admin-v2/community?page=1'))
  assert.ok(middle.includes('/admin-v2/community?page=3'))
})
test('comment lookup sends the page size used by the comment list', async () => {
  const calls = []
  const api = load(
    '../lib/api/community.ts',
    {},
    {
      fetch: async (url) => {
        calls.push(url)
        return { ok: true, json: async () => ({ page: 2, limit: 40 }) }
      },
    },
  )
  await api.getCommentLocationInTopic('topic-id', 'comment-id', 40)
  assert.equal(
    calls[0],
    '/api/admin/forum/topics/topic-id/comments/comment-id/location?limit=40',
  )
})
