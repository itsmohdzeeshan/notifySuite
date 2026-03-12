import { useState, useMemo, useRef, KeyboardEvent, useEffect } from 'react'
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  PlusIcon,
  TagIcon,
  PencilIcon,
  TrashIcon,
  UsersIcon,
  BellIcon,
  XMarkIcon,
  ExclamationCircleIcon
} from '@heroicons/react/24/outline'
import { Dialog, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import './Tags.css'
import { TagService } from '../../services/tag.service'
import { apiService } from '../../services/api.service'
import { useParams } from 'react-router-dom'
import EmptyTagsSvg from '../../components/svg/EmptyTagsSvg'

interface Tag {
  id: string
  name: string
  description: string
  color: string
  subscriberCount?: number
  notificationCount?: number
  createdAt: string
  lastUsed: string
}

type SortField = 'name' | 'subscriberCount' | 'notificationCount' | 'lastUsed'

interface FilterState {
  sortBy: SortField
  sortOrder: 'asc' | 'desc'
  searchQuery: string
}

interface TagFormData {
  name: string
  description: string
  color: string
}

const DEFAULT_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#F59E0B', // amber
  '#EF4444', // red
  '#6B7280', // gray
  '#000000', // black
]

export default function Tags() {
  // Mock data for tags
  const [tags, setTags] = useState<Tag[]>([
    // {
    //   id: '1',
    //   name: 'premium',
    //   description: 'Premium subscribers with special access',
    //   color: '#3B82F6', // blue
    //   subscriberCount: 150,
    //   notificationCount: 45,
    //   createdAt: '2024-01-15T10:00:00Z',
    //   lastUsed: '2024-03-20T15:30:00Z'
    // },
    // {
    //   id: '2',
    //   name: 'beta-tester',
    //   description: 'Early adopters testing new features',
    //   color: '#10B981', // green
    //   subscriberCount: 75,
    //   notificationCount: 32,
    //   createdAt: '2024-02-01T08:00:00Z',
    //   lastUsed: '2024-03-19T12:00:00Z'
    // },
    // {
    //   id: '3',
    //   name: 'mobile-user',
    //   description: 'Users who primarily use mobile app',
    //   color: '#8B5CF6', // purple
    //   subscriberCount: 300,
    //   notificationCount: 120,
    //   createdAt: '2024-01-20T09:00:00Z',
    //   lastUsed: '2024-03-18T16:45:00Z'
    // }
  ])
  const { projectId } = useParams<{ projectId: string }>();

  const [filters, setFilters] = useState<FilterState>({
    sortBy: 'name',
    sortOrder: 'asc',
    searchQuery: ''
  })

  const [showFilters, setShowFilters] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [selectedTag, setSelectedTag] = useState<Tag | null>(null)
  const [formData, setFormData] = useState<TagFormData>({
    name: '',
    description: '',
    color: DEFAULT_COLORS[0]
  })
  const [error, setError] = useState<string | null>(null)

  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    if (!projectId) return;
    const fetchTags = async () => {
      try {
        const { data, total } = await TagService.listTags(projectId, currentPage, itemsPerPage);
        setTags(data.map(tag => ({
          id: tag.id,
          name: tag.name,
          description: tag.description ?? '',
          color: tag.colorCode || DEFAULT_COLORS[0],
          subscriberCount: tag.subscriberCount ?? 0,
          notificationCount: tag.notificationCount ?? 0,
          createdAt: tag.createdAt,
          lastUsed: tag.updatedAt || tag.createdAt,
        })));
        setTotal(total);
      } catch (err) {
        setTags([]);
        setTotal(0);
      }
    };
    fetchTags();
  }, [projectId, currentPage]);

  const filteredAndSortedTags = useMemo(() => {
    return tags
      .filter(tag => {
        const searchLower = filters.searchQuery.toLowerCase()
        return filters.searchQuery === '' ||
          tag.name.toLowerCase().includes(searchLower) ||
          tag.description.toLowerCase().includes(searchLower)
      })
      .sort((a, b) => {
        const aValue = a[filters.sortBy]
        const bValue = b[filters.sortBy]
        
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return filters.sortOrder === 'asc'
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue)
        }
        
        return filters.sortOrder === 'asc'
          ? (aValue as number) - (bValue as number)
          : (bValue as number) - (aValue as number)
      })
  }, [tags, filters])

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      setError('Tag name is required')
      return
    }
    if (tags.some(tag => tag.name.toLowerCase() === formData.name.toLowerCase())) {
      setError('A tag with this name already exists')
      return
    }
    try {
      // TODO: Replace with actual projectId and tenantId from context or props
      // const projectId = projectId;
      const newTag = await TagService.createTag(projectId!, {
        name: formData.name,
        description: formData.description,
        colorCode: formData.color,
      })
      console.log(newTag)
      setTags(prev => [...prev, {
        ...newTag,
        description: newTag.description ?? '',
        color: newTag.colorCode || formData.color,
        subscriberCount: 0,
        notificationCount: 0,
        lastUsed: newTag.updatedAt || newTag.createdAt,
      }])
      setIsCreateModalOpen(false)
      setFormData({ name: '', description: '', color: DEFAULT_COLORS[0] })
      setError(null)
    } catch (err) {
      setError((err as any)?.response?.data?.message || 'Failed to create tag')
    }
  }

  const handleEdit = () => {
    if (!selectedTag) return

    // Validate form
    if (!formData.name.trim()) {
      setError('Tag name is required')
      return
    }

    // Check for duplicate names (excluding current tag)
    if (tags.some(tag => 
      tag.id !== selectedTag.id && 
      tag.name.toLowerCase() === formData.name.toLowerCase()
    )) {
      setError('A tag with this name already exists')
      return
    }

    // Update tag
    setTags(prev => prev.map(tag => 
      tag.id === selectedTag.id
        ? {
            ...tag,
            name: formData.name,
            description: formData.description,
            color: formData.color
          }
        : tag
    ))

    setIsEditModalOpen(false)
    setSelectedTag(null)
    setFormData({
      name: '',
      description: '',
      color: DEFAULT_COLORS[0]
    })
    setError(null)
  }

  const handleDelete = (tagId: string) => {
    if (window.confirm('Are you sure you want to delete this tag? This action cannot be undone.')) {
      setTags(prev => prev.filter(tag => tag.id !== tagId))
    }
  }

  const openEditModal = (tag: Tag) => {
    setSelectedTag(tag)
    setFormData({
      name: tag.name,
      description: tag.description,
      color: tag.color
    })
    setIsEditModalOpen(true)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>, colors: string[]) => {
    const currentIndex = colors.indexOf(formData.color)
    let newIndex = currentIndex

    switch (e.key) {
      case 'ArrowRight':
        newIndex = (currentIndex + 1) % colors.length
        break
      case 'ArrowLeft':
        newIndex = (currentIndex - 1 + colors.length) % colors.length
        break
      default:
        return
    }

    setFormData(prev => ({ ...prev, color: colors[newIndex] }))
  }

  return (
    <div className="tags-container">
      <div className="tags-header">
        <div>
          <h1 className="tags-title">Tags</h1>
          <p className="tags-subtitle">
            Manage your notification tags and their associated subscribers
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="create-tag-button"
        >
          <PlusIcon className="icon" />
          Create Tag
        </button>
      </div>

      {/* Search and Filters */}
      <div className="search-filter-container">
        <div className="search-container">
          <MagnifyingGlassIcon className="search-icon" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
            className="search-input"
            placeholder="Search tags..."
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className="filter-button"
        >
          <FunnelIcon className="icon" />
          Sort
        </button>
      </div>

      {/* Sort Panel */}
      {showFilters && (
        <div className="filter-panel">
          <div className="filter-group">
            <label className="filter-label">Sort By</label>
            <select
              value={filters.sortBy}
              onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as SortField }))}
              className="filter-select"
            >
              <option value="name">Name</option>
              <option value="subscriberCount">Subscribers</option>
              <option value="notificationCount">Notifications</option>
              <option value="lastUsed">Last Used</option>
            </select>
          </div>

          <div className="filter-group">
            <label className="filter-label">Order</label>
            <select
              value={filters.sortOrder}
              onChange={(e) => setFilters(prev => ({ ...prev, sortOrder: e.target.value as FilterState['sortOrder'] }))}
              className="filter-select"
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </div>
      )}

      {/* Tags Grid */}
      <div className="tags-grid">
        {filteredAndSortedTags.map((tag) => (
          <div key={tag.id} className="tag-card">
            <div className="tag-card-content">
              <div className="tag-header">
                <div className="tag-info">
                  <div
                    className="tag-icon"
                    style={{ backgroundColor: tag.color }}
                  >
                    <TagIcon />
                  </div>
                  <div className="tag-details">
                    <h3 className="tag-name">{tag.name}</h3>
                    <p className="tag-description">{tag.description}</p>
                  </div>
                </div>
                <div className="tag-actions">
                  <button
                    type="button"
                    onClick={() => openEditModal(tag)}
                    className="tag-action-button"
                  >
                    <PencilIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tag.id)}
                    className="tag-action-button delete"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            </div>
            <div className="tag-stats">
              <div className="tag-stat-row">
                <div className="tag-stat">
                  <UsersIcon />
                  {tag.subscriberCount} subscribers
                </div>
                <div className="tag-stat">
                  <BellIcon />
                  {tag.notificationCount} notifications
                </div>
              </div>
              <div className="tag-last-used">
                Last used: {new Date(tag.lastUsed).toLocaleDateString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Tag Modal */}
      <Transition appear show={isCreateModalOpen} as={Fragment}>
        <Dialog as="div" className="modal-overlay" onClose={() => setIsCreateModalOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <Dialog.Title className="modal-title">
                Create New Tag
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="modal-close"
              >
                <XMarkIcon />
              </button>
            </div>

            {error && (
              <div className="error-message">
                <ExclamationCircleIcon />
                <p className="error-text">{error}</p>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="form-input"
                placeholder="e.g. premium-users"
              />
              <p className="form-helper">
                Use a unique, descriptive name for the tag
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="form-textarea"
                placeholder="Describe the purpose of this tag"
                rows={3}
              />
              <p className="form-helper">
                Brief description to help others understand the tag's purpose
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Color
              </label>
              <div 
                className="color-picker"
                onKeyDown={(e) => handleKeyDown(e, DEFAULT_COLORS)}
                role="radiogroup"
                aria-label="Select tag color"
              >
                {DEFAULT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, color }))}
                    className={`color-option ${formData.color === color ? 'selected' : ''}`}
                    style={{ backgroundColor: color }}
                    role="radio"
                    aria-checked={formData.color === color}
                    tabIndex={formData.color === color ? 0 : -1}
                  />
                ))}
              </div>
              <p className="form-helper">
                Use arrow keys to navigate colors
              </p>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="button button-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                className="button button-primary"
              >
                Create Tag
              </button>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Edit Tag Modal */}
      <Transition appear show={isEditModalOpen} as={Fragment}>
        <Dialog as="div" className="modal-overlay" onClose={() => setIsEditModalOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <Dialog.Title className="modal-title">
                Edit Tag
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="modal-close"
              >
                <XMarkIcon />
              </button>
            </div>

            {error && (
              <div className="error-message">
                <ExclamationCircleIcon />
                <p className="error-text">{error}</p>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="form-input"
                placeholder="e.g. premium-users"
              />
              <p className="form-helper">
                Use a unique, descriptive name for the tag
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="form-textarea"
                placeholder="Describe the purpose of this tag"
                rows={3}
              />
              <p className="form-helper">
                Brief description to help others understand the tag's purpose
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Color
              </label>
              <div 
                className="color-picker"
                onKeyDown={(e) => handleKeyDown(e, DEFAULT_COLORS)}
                role="radiogroup"
                aria-label="Select tag color"
              >
                {DEFAULT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, color }))}
                    className={`color-option ${formData.color === color ? 'selected' : ''}`}
                    style={{ backgroundColor: color }}
                    role="radio"
                    aria-checked={formData.color === color}
                    tabIndex={formData.color === color ? 0 : -1}
                  />
                ))}
              </div>
              <p className="form-helper">
                Use arrow keys to navigate colors
              </p>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="button button-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEdit}
                className="button button-primary"
              >
                Save Changes
              </button>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Empty State */}
      {tags.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12">
            <EmptyTagsSvg className="mx-auto mb-4" width={250} height={250} />
            <button
            onClick={() => setIsCreateModalOpen(true)}
            className="text-indigo-600 hover:text-indigo-700 font-semibold text-base px-6 py-3 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition"
          >
            + Create your first tag
          </button>

        </div>
      )}
    </div>
  )
} 