export interface MembersPaginationProps {
  summary: string;
  pageNumbers: readonly number[];
  currentPage: number;
  onPageChange: (page: number) => void;
}

const plainButtonClass =
  "rounded-ui-sm px-2 py-1 text-sm text-ui-text-muted transition hover:bg-ui-surface-2 hover:text-ui-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

/** Pagination strip rendered at the bottom of the members card. */
export function MembersPagination({
  summary,
  pageNumbers,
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

        {pageNumbers.map((page) => {
          const isCurrent = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              aria-label={`Page ${page}`}
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => onPageChange(page)}
              className={
                isCurrent
                  ? "min-w-8 rounded-ui-sm bg-ui-tone-accent-bg px-2 py-1 text-sm font-semibold text-ui-tone-accent-fg"
                  : plainButtonClass + " min-w-8"
              }
            >
              {page}
            </button>
          );
        })}

        <button
          type="button"
          className={plainButtonClass}
          disabled={currentPage >= pageNumbers.length}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next<span aria-hidden="true"> →</span>
        </button>
      </div>
    </nav>
  );
}

export default MembersPagination;
