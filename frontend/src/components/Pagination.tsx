import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export default function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
  const showPages = pages.filter(page => {
    // Always show first and last pages
    if (page === 1 || page === totalPages) return true
    // Show pages around current page
    return Math.abs(page - currentPage) <= 1
  })

  // Add ellipsis where needed
  const pagesWithEllipsis = showPages.reduce((acc: (number | string)[], page, i) => {
    if (i > 0) {
      const prevPage = showPages[i - 1]
      if (page - prevPage > 1) {
        acc.push('...')
      }
    }
    acc.push(page)
    return acc
  }, [])

  return (
    <div className="pagination">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="pagination-arrow"
        aria-label="Previous page"
      >
        <ChevronLeftIcon className="pagination-icon" />
      </button>

      <div className="pagination-pages">
        {pagesWithEllipsis.map((page, index) => (
          typeof page === 'number' ? (
            <button
              key={index}
              onClick={() => onPageChange(page)}
              className={`pagination-page ${currentPage === page ? 'active' : ''}`}
            >
              {page}
            </button>
          ) : (
            <span key={index} className="pagination-ellipsis">
              {page}
            </span>
          )
        ))}
      </div>

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="pagination-arrow"
        aria-label="Next page"
      >
        <ChevronRightIcon className="pagination-icon" />
      </button>
    </div>
  )
} 