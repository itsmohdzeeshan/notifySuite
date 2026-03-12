import { useEffect, useState } from 'react'
import {
  PencilIcon,
  TrashIcon,
  PlusIcon,
  DocumentDuplicateIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import '../../styles/Templates.css'
import { useProject } from '../../contexts/ProjectContext'
import { templateService, Template, CreateTemplateDto, UpdateTemplateDto } from '../../services/template.service'
import TableSkeleton from '../../components/TableSkeleton'
import { useToast } from '../../contexts/ToastContext'

const Templates = () => {
  const { projectId } = useProject();
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  const [form, setForm] = useState<{ name: string; title: string; message: string; variables: string }>({
    name: '',
    title: '',
    message: '',
    variables: ''
  })
  const [error, setError] = useState<string | null>(null)
  const { showToast } = useToast();

  const fetchTemplates = async () => {
    if (!projectId) return;
    setLoading(true)
    try {
      const data = await templateService.list(projectId)
      setTemplates(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTemplates()
    // eslint-disable-next-line
  }, [projectId])

  const openNewTemplateModal = () => {
    setEditingTemplate(null)
    setForm({ name: '', title: '', message: '', variables: '' })
    setIsEditing(true)
  }

  const openEditTemplateModal = (template: Template) => {
    setEditingTemplate(template)
    setForm({
      name: template.name,
      title: template.title,
      message: template.message,
      variables: template.variables.join(', ')
    })
    setIsEditing(true)
  }

  const handleDelete = async (templateId: string) => {
    if (!projectId) return;
    try {
      await templateService.remove(projectId, templateId)
      await fetchTemplates()
      showToast('Template deleted successfully', 'success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred')
      showToast('Failed to delete template', 'error')
    } finally {
      setShowDeleteConfirm(null)
    }
  }

  const handleClone = async (templateId: string) => {
    if (!projectId) return;
    try {
      await templateService.clone(projectId, templateId)
      await fetchTemplates()
      showToast('Template cloned successfully', 'success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred')
      showToast('Failed to clone template', 'error')
    }
  }

  const handleModalSave = async () => {
    if (!projectId) return;
    const variables = form.variables.split(',').map(v => v.trim()).filter(Boolean)
    try {
      if (editingTemplate) {
        await templateService.update(projectId, editingTemplate.id, {
          name: form.name,
          title: form.title,
          message: form.message,
          variables
        })
      } else {
        await templateService.create(projectId, {
          name: form.name,
          title: form.title,
          message: form.message,
          variables
        })
      }
      setIsEditing(false)
      await fetchTemplates()
      showToast('Template saved successfully', 'success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred')
      showToast('Failed to save template', 'error')
    }
  }

  return (
    <div className="px-2 sm:px-4 md:px-6 lg:px-8 w-full max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Notification Templates</h1>
          <p className="mt-2 text-sm text-gray-700">
            Create and manage reusable notification templates with variables.
          </p>
        </div>
        <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
          <button
            type="button"
            onClick={openNewTemplateModal}
            className="block w-full sm:w-auto rounded-md bg-indigo-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <PlusIcon className="inline-block h-5 w-5 mr-2" />
            New Template
          </button>
        </div>
      </div>
      <div className="mt-8 flow-root">
        <div className="-mx-2 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
            <div className="overflow-x-auto shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-xs sm:text-sm font-semibold text-gray-900 sm:pl-6">
                      Template Name
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Preview
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Variables
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Usage
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Last Used
                    </th>
                    <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {loading ? (
                    <TableSkeleton rows={5} cols={6} />
                  ) : error ? (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-red-600">{error}</td>
                    </tr>
                  ) : templates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-gray-500">No templates found</td>
                    </tr>
                  ) : templates.map((template) => (
                    <tr key={template.id} className="cursor-pointer hover:bg-gray-50">
                      <td className="whitespace-nowrap py-4 pl-4 pr-3 text-xs sm:text-sm font-medium text-gray-900 sm:pl-6">
                        <div className="flex items-center">
                          <DocumentDuplicateIcon className="h-5 w-5 text-gray-400 mr-2" />
                          <span className="truncate max-w-[120px] sm:max-w-xs">{template.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-xs sm:text-sm text-gray-500 max-w-xs truncate">
                        <div className="font-medium truncate">{template.title}</div>
                        <div className="truncate">{template.message}</div>
                      </td>
                      <td className="px-3 py-4 text-xs sm:text-sm text-gray-500">
                        <div className="flex flex-wrap gap-1">
                          {template.variables.map(variable => (
                            <span
                              key={variable}
                              className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10"
                            >
                              {variable}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-4 text-xs sm:text-sm text-gray-500">
                        {template.useCount} times
                      </td>
                      <td className="px-3 py-4 text-xs sm:text-sm text-gray-500">
                        {template.lastUsed ? new Date(template.lastUsed).toLocaleDateString() : '-'}
                      </td>
                      <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-xs sm:text-sm font-medium sm:pr-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditTemplateModal(template);
                            }}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            <PencilIcon className="h-5 w-5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowDeleteConfirm(template.id);
                            }}
                            className="text-red-600 hover:text-red-900"
                          >
                            <TrashIcon className="h-5 w-5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClone(template.id);
                            }}
                            className="text-gray-500 hover:text-indigo-600"
                          >
                            <DocumentDuplicateIcon className="h-5 w-5" />
                          </button>
                        </div>
                        {showDeleteConfirm === template.id && (
                          <div className="absolute right-0 top-0 mt-2 w-48 rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 z-10">
                            <div className="p-4">
                              <p className="text-sm text-gray-500">Delete this template?</p>
                              <div className="mt-3 flex flex-col sm:flex-row justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowDeleteConfirm(null);
                                  }}
                                  className="rounded bg-white px-2 py-1 text-xs font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 w-full sm:w-auto"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(template.id);
                                  }}
                                  className="rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white shadow-sm hover:bg-red-500 w-full sm:w-auto"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {/* Template Editor Modal */}
      {isEditing && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity z-40 flex items-center justify-center">
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center">
            <div className="flex min-h-full items-end justify-center p-2 sm:p-4 text-center sm:items-center sm:p-0 w-full">
              <div className="template-modal w-full max-w-lg sm:max-w-xl md:max-w-2xl lg:max-w-3xl mx-auto">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="template-close-button"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
                <div className="sm:flex sm:items-start">
                  <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left w-full">
                    <h3 className="template-modal-title">
                      {editingTemplate ? 'Edit Template' : 'New Template'}
                    </h3>
                    <div className="mt-4">
                      <form className="template-form" onSubmit={e => { e.preventDefault(); handleModalSave(); }}>
                        <div className="template-form-group">
                          <label htmlFor="name" className="template-label">
                            Template Name
                          </label>
                          <input
                            type="text"
                            id="name"
                            className="template-input"
                            value={form.name}
                            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                            placeholder="Enter template name"
                            required
                          />
                          <p className="template-placeholder">Choose a descriptive name for this template</p>
                        </div>
                        <div className="template-form-group">
                          <label htmlFor="title" className="template-label">
                            Notification Title
                          </label>
                          <input
                            type="text"
                            id="title"
                            className="template-input"
                            value={form.title}
                            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                            placeholder="Use {{variable}} for dynamic content"
                            required
                          />
                          <p className="template-placeholder">Title that will be shown in the notification</p>
                        </div>
                        <div className="template-form-group">
                          <label htmlFor="message" className="template-label">
                            Message
                          </label>
                          <textarea
                            id="message"
                            rows={4}
                            className="template-textarea"
                            value={form.message}
                            onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                            placeholder="Use {{variable}} for dynamic content"
                            required
                          />
                          <p className="template-placeholder">Main content of the notification</p>
                        </div>
                        <div className="template-form-group">
                          <label htmlFor="variables" className="template-label">
                            Variables (comma-separated)
                          </label>
                          <input
                            type="text"
                            id="variables"
                            className="template-input"
                            value={form.variables}
                            onChange={e => setForm(f => ({ ...f, variables: e.target.value }))}
                            placeholder="name, app_name, feature_name"
                          />
                          <p className="template-placeholder">List of variables used in the template</p>
                        </div>
                        <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse gap-2">
                          <button
                            type="submit"
                            className="template-button-primary sm:ml-3 sm:w-auto w-full"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="template-button-secondary sm:mt-0 sm:w-auto w-full"
                            onClick={() => setIsEditing(false)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Templates 