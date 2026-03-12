import { useState } from 'react'
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'

interface FilterOption {
  id: string
  label: string
  value: string
}

interface SearchAndFilterProps {
  searchPlaceholder?: string
  onSearch: (query: string) => void
  onFilterChange: (filters: Record<string, string>) => void
  filters: {
    id: string
    label: string
    options: FilterOption[]
    value: string
  }[]
  className?: string
}

export default function SearchAndFilter({
  searchPlaceholder = 'Search...',
  onSearch,
  onFilterChange,
  filters,
  className = ''
}: SearchAndFilterProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    onSearch(value)
  }

  const handleFilterChange = (filterId: string, value: string) => {
    onFilterChange({ [filterId]: value })
  }

  const clearFilters = () => {
    filters.forEach(filter => {
      onFilterChange({ [filter.id]: 'all' })
    })
  }

  const hasActiveFilters = filters.some(filter => filter.value !== 'all')

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="relative rounded-md shadow-sm">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              className="block w-full rounded-md border-0 py-1.5 pl-10 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6"
              placeholder={searchPlaceholder}
            />
            {searchQuery && (
              <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    onSearch('')
                  }}
                  className="text-gray-400 hover:text-gray-600 focus:outline-none"
                >
                  <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center rounded-md px-3 py-2 text-sm font-semibold shadow-sm ring-1 ring-inset ${
            hasActiveFilters
              ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
              : 'bg-white text-gray-900 ring-gray-300 hover:bg-gray-50'
          }`}
        >
          <FunnelIcon className="h-5 w-5 mr-2 text-gray-400" />
          Filters
          {hasActiveFilters && (
            <span className="ml-2 inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
              {filters.filter(f => f.value !== 'all').length}
            </span>
          )}
        </button>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-white p-4 rounded-lg shadow ring-1 ring-black ring-opacity-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {filters.map(filter => (
              <div key={filter.id} className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {filter.label}
                </label>
                <select
                  value={filter.value}
                  onChange={(e) => handleFilterChange(filter.id, e.target.value)}
                  className="block w-full rounded-md border-0 py-1.5 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-indigo-600 sm:text-sm sm:leading-6"
                >
                  <option value="all">All {filter.label}</option>
                  {filter.options.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <div className="flex items-end">
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center rounded-md bg-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-300"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 