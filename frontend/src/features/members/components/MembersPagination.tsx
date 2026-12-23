export interface MembersPaginationProps {
  summary: string;
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
}

const plainButtonClass =
  "rounded-ui-sm px-2 py-1 text-sm text-ui-text-muted transition hover:bg-ui-surface-2 hover:text-ui-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

/** Pages to show: all when few, otherwise first/last around the current page. */
function visiblePages(totalPages: number, currentPage: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages = new Set(
    [1, 2, currentPage - 1, currentPage, currentPage + 1, totalPages - 1, totalPages].filter(
      (page) => page >= 1 && page <= totalPages,
    ),
  );
  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | "ellipsis")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push("ellipsis");
    }
    result.push(page);
  });
  return result;
}

/** Pagination strip rendered at the bottom of the members card. */
export function MembersPagination({
  summary,
  totalPages,
  currentPage,
  onPageChange,
}: MembersPaginationProps) {
  return (
    <nav
      aria-label="Members pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border px-4 py-3 sm:px-5"
    >
      <p className="text-sm text-ui-text-muted" aria-live="polite">
        {summary}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          className={plainButtonClass}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <span aria-hidden="true">← </span>
          Previous
        </button>

        {visiblePages(totalPages, currentPage).map((page, index) =>
          page === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              className="px-1 text-sm text-ui-text-muted"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              aria-label={`Page ${page}`}
              aria-current={page === currentPage ? "page" : undefined}
              onClick={() => onPageChange(page)}
              className={
                page === currentPage
                  ? "min-w-8 rounded-ui-sm bg-ui-tone-accent-bg px-2 py-1 text-sm font-semibold text-ui-tone-accent-fg"
                  : plainButtonClass + " min-w-8"
              }
            >
              {page}
            </button>
          ),
        )}

        <button
          type="button"
          className={plainButtonClass}
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next<span aria-hidden="true"> →</span>
        </button>
      </div>
    </nav>
  );
}

export default MembersPagination;
