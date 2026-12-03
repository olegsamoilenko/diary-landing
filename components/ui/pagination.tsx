import Link from 'next/link'
import { useSearchParams, usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default function Pagination({
  page,
  pageCount,
  isComponent = false,
  onPress,
  searchTermPages,
  labels = { previous: 'Prev', next: 'Next' },
}: {
  page: number
  pageCount: number
  isComponent?: boolean
  onPress?: (p: number) => void
  searchTermPages?: number[]
  labels?: { previous: string; next: string }
}) {
  const pathname = usePathname()
  const params = useSearchParams()

  const makeHref = (p: number) => {
    const sp = new URLSearchParams(params.toString())
    sp.set('page', String(p))
    return `${pathname}?${sp.toString()}`
  }

  const handlePressButton = (p: number) => {
    if (p < 1 || p > pageCount) return

    if (onPress && isComponent) {
      onPress(p)
    }
  }

  const prevDisabled = page <= 1
  const nextDisabled = page >= pageCount

  const windowSize = 5
  const start = Math.max(1, page - Math.floor(windowSize / 2))
  const end = Math.min(pageCount, start + windowSize - 1)
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i)

  const isSearchTermPage = (p: number) => searchTermPages?.includes(p) ?? false

  return (
    <div className="my-4 flex flex-wrap items-center gap-2">
      {isComponent ? (
        <>
          <Button
            variant="outline"
            size="sm"
            disabled={prevDisabled}
            onClick={() => handlePressButton(page - 1)}
          >
            {labels.previous}
          </Button>

          {start > 1 && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handlePressButton(1)}
              >
                1
              </Button>
              {start > 2 && <span className="px-1">…</span>}
            </>
          )}

          {pages.map((p) => (
            <Button
              key={p}
              size="sm"
              aria-current={p === page ? 'page' : undefined}
              variant={p === page ? 'default' : 'ghost'}
              className={
                isSearchTermPage(p) ? 'font-semibold text-red-400' : undefined
              }
              onClick={() => handlePressButton(p)}
            >
              {p}
            </Button>
          ))}

          {end < pageCount && (
            <>
              {end < pageCount - 1 && <span className="px-1">…</span>}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handlePressButton(pageCount)}
              >
                {pageCount}
              </Button>
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={nextDisabled}
            onClick={() => handlePressButton(page + 1)}
          >
            {labels.next}
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="outline"
            size="sm"
            asChild={!prevDisabled}
            disabled={prevDisabled}
          >
            {prevDisabled ? (
              labels.previous
            ) : (
              <Link href={makeHref(page - 1)}>{labels.previous}</Link>
            )}
          </Button>

          {start > 1 && (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href={makeHref(1)}>1</Link>
              </Button>
              {start > 2 && <span className="px-1">…</span>}
            </>
          )}

          {pages.map((p) => (
            <Button
              key={p}
              size="sm"
              variant={p === page ? 'default' : 'ghost'}
              asChild
            >
              <Link
                href={makeHref(p)}
                aria-current={p === page ? 'page' : undefined}
              >
                {p}
              </Link>
            </Button>
          ))}

          {end < pageCount && (
            <>
              {end < pageCount - 1 && <span className="px-1">…</span>}
              <Button variant="ghost" size="sm" asChild>
                <Link href={makeHref(pageCount)}>{pageCount}</Link>
              </Button>
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            asChild={!nextDisabled}
            disabled={nextDisabled}
          >
            {nextDisabled ? (
              labels.next
            ) : (
              <Link href={makeHref(page + 1)}>{labels.next}</Link>
            )}
          </Button>
        </>
      )}
    </div>
  )
}
