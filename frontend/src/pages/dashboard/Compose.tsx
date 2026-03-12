import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useProject } from '../../contexts/ProjectContext'
import { 
  PaperAirplaneIcon, 
  PhotoIcon, 
  LinkIcon, 
  ClockIcon, 
  CheckCircleIcon, 
  XMarkIcon,
  DocumentDuplicateIcon,
  TagIcon,
  UsersIcon,
  GlobeAltIcon,
  EyeIcon,
  EyeSlashIcon,
  SparklesIcon,
  ChartBarIcon
} from '@heroicons/react/24/outline'
import DatePicker from 'react-datepicker'
import "react-datepicker/dist/react-datepicker.css"
import '../../styles/Compose.css'
import { notificationService, CreateNotificationDto, NotificationChannel, NotificationPriority } from '../../services/notification.service'
import { useToast } from '../../contexts/ToastContext'
import { projectSettingsService } from '../../services/project-settings.service'

interface Template {
  id: string
  name: string
  title: string
  message: string
  variables: string[]
}

interface Tag {
  id: string
  name: string
  count: number
}

interface TargetAudience {
  platform: 'all' | 'ios' | 'android' | 'web'
  segment: 'all' | 'active' | 'inactive' | 'new'
  language: 'all' | 'en' | 'es' | 'fr'
  tags: string[]
}

export default function Compose() {
  const { currentUser } = useAuth()
  const { environment } = useProject()
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isScheduled = searchParams.get('schedule') === 'true'
  const [showScheduleOptions, setShowScheduleOptions] = useState(isScheduled)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [deepLink, setDeepLink] = useState('')
  const [scheduledDate, setScheduledDate] = useState('')
  const [scheduledTime, setScheduledTime] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringInterval, setRecurringInterval] = useState('daily')
  const [targeting, setTargeting] = useState<TargetAudience>({
    platform: 'all',
    segment: 'all',
    language: 'all',
    tags: []
  })
  const [loading, setLoading] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({})
  const [availableTags, setAvailableTags] = useState<Tag[]>([
    { id: '1', name: 'premium', count: 1200 },
    { id: '2', name: 'beta-users', count: 500 },
    { id: '3', name: 'early-adopters', count: 800 }
  ])
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  
  // Job URL feature states
  const [jobUrl, setJobUrl] = useState('')
  const [isFetchingJob, setIsFetchingJob] = useState(false)
  const [showJobSection, setShowJobSection] = useState(false)
  
  // Interactive features states
  const [showPreview, setShowPreview] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [typingTimeout, setTypingTimeout] = useState<NodeJS.Timeout | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  
  // Project UI settings for accurate preview
  const [projectUISettings, setProjectUISettings] = useState({
    backgroundColor: '#ffffff',
    textColor: '#000000',
    borderColor: '#e5e7eb',
    placement: 'bottom-right',
    defaultIconUrl: '',
    defaultClickAction: 'Open App',
    defaultPriority: 'default',
    enableBadgeCount: false,
    enableSound: false
  })
  
  const { showToast } = useToast()

  // Add to state
  const [logoUrl, setLogoUrl] = useState('');

  // Get tomorrow's date in YYYY-MM-DD format for min date
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minDate = tomorrow.toISOString().split('T')[0]

  // Set initial schedule state based on URL parameter
  useEffect(() => {
    setShowScheduleOptions(isScheduled)
  }, [isScheduled])

  // Fetch project UI settings for accurate preview
  useEffect(() => {
    if (projectId) {
      projectSettingsService.getProjectSettings(projectId)
        .then((settingsData) => {
          // Handle the response structure: { data: { settings: {...} } }
          const settings = (settingsData as any)?.data?.settings || (settingsData as any)?.settings || settingsData || {}
          setProjectUISettings({
            backgroundColor: settings.backgroundColor || '#ffffff',
            textColor: settings.textColor || '#000000',
            borderColor: settings.borderColor || '#e5e7eb',
            placement: settings.placement || 'bottom-right',
            defaultIconUrl: settings.defaultIconUrl || '',
            defaultClickAction: settings.defaultClickAction || 'Open App',
            defaultPriority: settings.defaultPriority || 'default',
            enableBadgeCount: !!settings.enableBadgeCount,
            enableSound: !!settings.enableSound
          })
        })
        .catch((error) => {
          console.error('Failed to load project UI settings:', error)
        })
    }
  }, [projectId])

  // Handle typing animation
  const handleTyping = (setter: (value: string) => void, value: string) => {
    setter(value)
    setIsTyping(true)
    
    if (typingTimeout) {
      clearTimeout(typingTimeout)
    }
    
    const timeout = setTimeout(() => {
      setIsTyping(false)
    }, 1000)
    
    setTypingTimeout(timeout)
  }

  // Interactive suggestions
  const getSuggestions = () => {
    const suggestions = []
    if (title.length < 10) {
      suggestions.push('Try a more descriptive title (10+ characters)')
    }
    if (message.length < 20) {
      suggestions.push('Add more details to your message (20+ characters)')
    }
    // if (!selectedTags.length) {
    //   suggestions.push('Add tags to target specific user segments')
    // }
    if (!imageUrl && !deepLink) {
      suggestions.push('Consider adding an image or deep link for better engagement')
    }
    return suggestions
  }

  const resetForm = () => {
    setTitle('')
    setMessage('')
    setImageUrl('')
    setDeepLink('')
    setScheduledDate('')
    setScheduledTime('')
    setIsRecurring(false)
    setRecurringInterval('daily')
    setTargeting({
      platform: 'all',
      segment: 'all',
      language: 'all',
      tags: []
    })
    setSelectedTemplate(null)
    setTemplateVariables({})
    setSelectedTags([])
    setJobUrl('')
    setShowJobSection(false)
    setShowPreview(false)
    setIsTyping(false)
    setShowSuggestions(false)
    setProjectUISettings({
      backgroundColor: '#ffffff',
      textColor: '#000000',
      borderColor: '#e5e7eb',
      placement: 'bottom-right',
      defaultIconUrl: '',
      defaultClickAction: 'Open App',
      defaultPriority: 'default',
      enableBadgeCount: false,
      enableSound: false
    })
    setLogoUrl('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    
    if (!projectId) {
      showToast('Project ID is required', 'error')
      setLoading(false)
      return
    }
    
    try {
      const notificationData: CreateNotificationDto = {
        title,
        message,
        channel: NotificationChannel.PUSH,
        priority: NotificationPriority.NORMAL,
        data: {
          ...(imageUrl && { imageUrl }),
          ...(deepLink && { deepLink }),
          ...(logoUrl && { logoUrl }),
          ...(selectedTemplate && { templateId: selectedTemplate.id }),
          ...(selectedTags.length > 0 && { tags: selectedTags }),
          ...(targeting.platform !== 'all' && { platform: targeting.platform }),
          ...(targeting.segment !== 'all' && { segment: targeting.segment }),
          ...(targeting.language !== 'all' && { language: targeting.language })
        },
        environment
      }

      if (showScheduleOptions) {
        // Validate schedule fields
        if (!scheduledDate || !scheduledTime) {
          throw new Error('Please select both date and time for scheduling')
        }
        
        const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`)
        if (scheduledDateTime <= new Date()) {
          throw new Error('Scheduled time must be in the future')
        }

        notificationData.scheduledFor = scheduledDateTime.toISOString()
      }

      await notificationService.create(projectId, notificationData)
      console.log('Notification sent successfully!')
      showToast('Notification sent successfully!', 'success')
      resetForm()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send notification'
      showToast(errorMessage, 'error')
    } finally {
      setLoading(false)
    }
  }

  // Mock templates
  const templates: Template[] = [
    {
      id: '1',
      name: 'Welcome Message',
      title: 'Welcome, {{name}}!',
      message: 'Thank you for joining {{app_name}}. We hope you enjoy your experience!',
      variables: ['name', 'app_name']
    },
    {
      id: '2',
      name: 'Feature Update',
      title: 'New Feature: {{feature_name}}',
      message: 'We\'ve just launched {{feature_name}}! {{description}}',
      variables: ['feature_name', 'description']
    }
  ]

  // Handle template selection
  const handleTemplateChange = (templateId: string) => {
    const template = templates.find(t => t.id === templateId)
    if (template) {
      setSelectedTemplate(template)
      // Initialize variables
      const vars: Record<string, string> = {}
      template.variables.forEach(v => vars[v] = '')
      setTemplateVariables(vars)
      // Set title and message
      setTitle(template.title)
      setMessage(template.message)
    } else {
      setSelectedTemplate(null)
      setTemplateVariables({})
    }
  }

  // Update content with variables
  useEffect(() => {
    if (selectedTemplate && Object.keys(templateVariables).length > 0) {
      let newTitle = selectedTemplate.title
      let newMessage = selectedTemplate.message
      
      Object.entries(templateVariables).forEach(([key, value]) => {
        const regex = new RegExp(`{{${key}}}`, 'g')
        newTitle = newTitle.replace(regex, value)
        newMessage = newMessage.replace(regex, value)
      })

      setTitle(newTitle)
      setMessage(newMessage)
    }
  }, [selectedTemplate, templateVariables])

  // Handle tag selection
  const handleTagChange = (tagId: string) => {
    setSelectedTags(current => 
      current.includes(tagId)
        ? current.filter(id => id !== tagId)
        : [...current, tagId]
    )
  }

  // Function to fetch job/blog details from URL with multiple fallback methods
  const fetchJobDetails = async () => {
    if (!jobUrl.trim()) {
      showToast('Please enter a valid URL', 'error')
      return
    }

    setIsFetchingJob(true)
    try {
      // Try multiple proxy services in sequence
      const proxyServices = [
        `https://api.allorigins.win/get?url=${encodeURIComponent(jobUrl)}`,
        `https://cors-anywhere.herokuapp.com/${jobUrl}`,
        `https://thingproxy.freeboard.io/fetch/${jobUrl}`,
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(jobUrl)}`,
        `https://cors.bridged.cc/${jobUrl}`,
        `https://proxy.cors.sh/${jobUrl}`,
        `https://corsproxy.io/?${encodeURIComponent(jobUrl)}`
      ]

      let pageContent = null
      let lastError = null

      // Try each proxy service until one works
      for (const proxyUrl of proxyServices) {
        try {
          console.log(`Trying proxy: ${proxyUrl}`)
          
          const response = await fetch(proxyUrl, {
            method: 'GET',
            headers: {
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.5',
              'Accept-Encoding': 'gzip, deflate',
              'Connection': 'keep-alive',
              'Upgrade-Insecure-Requests': '1',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
          })

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`)
          }

          const contentType = response.headers.get('content-type')
          if (!contentType || !contentType.includes('text/html')) {
            throw new Error('Response is not HTML')
          }

          let data
          if (proxyUrl.includes('allorigins.win')) {
            // allorigins returns JSON with content in 'contents' field
            data = await response.json()
            pageContent = data.contents
          } else {
            // Other proxies return HTML directly
            pageContent = await response.text()
          }

          if (pageContent) {
            console.log(`Success with proxy: ${proxyUrl}`)
            break
          }
        } catch (error) {
          console.warn(`Proxy failed: ${proxyUrl}`, error)
          lastError = error
          continue
        }
      }

      if (!pageContent) {
        // If all proxies fail, try a simple fetch with basic headers
        try {
          console.log('Trying direct fetch with basic headers')
          const response = await fetch(jobUrl, {
            method: 'GET',
            headers: {
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'User-Agent': 'Mozilla/5.0 (compatible; NotifySuite/1.0)'
            },
            mode: 'no-cors' // This might work for some sites
          })
          
          if (response.ok) {
            pageContent = await response.text()
          }
        } catch (directError) {
          console.warn('Direct fetch also failed:', directError)
        }
      }

      // If all frontend methods fail, try backend service
      if (!pageContent) {
        try {
          console.log('Trying backend URL metadata service')
          const metadata = await notificationService.fetchUrlMetadata(jobUrl)
          
          // Auto-fill the form with backend data
          setTitle(metadata.title)
          setMessage(metadata.description)
          setDeepLink(metadata.url)
          if (metadata.logoUrl) setLogoUrl(metadata.logoUrl); else setLogoUrl('');
          if (metadata.postImageUrl) setImageUrl(metadata.postImageUrl); else setImageUrl('');
          
          showToast('URL details fetched successfully via backend!', 'success')
          return
        } catch (backendError) {
          console.warn('Backend service also failed:', backendError)
        }
      }

      if (!pageContent) {
        throw new Error(`Failed to fetch content from ${jobUrl}. All methods failed.`)
      }

      // Create a DOM parser to extract title and description
      const parser = new DOMParser()
      const doc = parser.parseFromString(pageContent, 'text/html')
      
      // Extract title with multiple fallbacks
      const pageTitle = doc.querySelector('title')?.textContent?.trim() || 
                       doc.querySelector('h1')?.textContent?.trim() || 
                       doc.querySelector('[property="og:title"]')?.getAttribute('content')?.trim() ||
                       doc.querySelector('[name="twitter:title"]')?.getAttribute('content')?.trim() ||
                       doc.querySelector('h2')?.textContent?.trim() ||
                       doc.querySelector('h3')?.textContent?.trim() ||
                       'No title found'
      
      // Extract description with multiple fallbacks
      const pageDescription = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ||
                             doc.querySelector('[property="og:description"]')?.getAttribute('content')?.trim() ||
                             doc.querySelector('[name="twitter:description"]')?.getAttribute('content')?.trim() ||
                             doc.querySelector('meta[name="summary"]')?.getAttribute('content')?.trim() ||
                             doc.querySelector('p')?.textContent?.trim()?.substring(0, 200) ||
                             'No description found'
      
      // Extract logo/favicon URL with multiple fallbacks
      const logoUrl = doc.querySelector('link[rel="icon"][sizes="32x32"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="icon"][sizes="16x16"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="shortcut icon"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="icon"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="mask-icon"]')?.getAttribute('href') ||
                     doc.querySelector('link[rel="image_src"]')?.getAttribute('href') ||
                     doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
                     doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
                     null
      const postImageUrl = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
                     doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
                     null
                     
      // Auto-fill the form
      setTitle(pageTitle)
      setMessage(pageDescription)
      setDeepLink(jobUrl)
      if (postImageUrl) setImageUrl(postImageUrl); else setImageUrl('');

      if (logoUrl) {
        // Handle relative URLs
        const fullLogoUrl = logoUrl.startsWith('http') ? logoUrl : new URL(logoUrl, jobUrl).href
        setLogoUrl(fullLogoUrl)
      }
      if (logoUrl) {
        // Handle relative URLs
        const fullLogoUrl = logoUrl.startsWith('http') ? logoUrl : new URL(logoUrl, jobUrl).href
        setLogoUrl(fullLogoUrl)
      }
      
      showToast('URL details fetched successfully!', 'success')
    } catch (error) {
      console.error('URL fetching error:', error)
      
      // Provide more specific error messages
      let errorMessage = 'Failed to fetch URL details. '
      const errorString = error instanceof Error ? error.message : String(error)
      
      if (errorString.includes('CORS')) {
        errorMessage += 'The website blocks external requests. Try a different URL.'
      } else if (errorString.includes('timeout')) {
        errorMessage += 'Request timed out. The website might be slow or unavailable.'
      } else if (errorString.includes('404')) {
        errorMessage += 'Page not found. Please check the URL.'
      } else if (errorString.includes('403')) {
        errorMessage += 'Access forbidden. The website blocks automated requests.'
      } else {
        errorMessage += 'Please check the URL and try again.'
      }
      
      // Add helpful suggestion
      const domain = extractDomain(jobUrl)
      errorMessage += ` You can manually enter the title and description for ${domain}.`
      
      showToast(errorMessage, 'error')
    } finally {
      setIsFetchingJob(false)
    }
  }

  // Helper function to manually extract domain for better UX
  const extractDomain = (url: string) => {
    try {
      const urlObj = new URL(url)
      return urlObj.hostname
    } catch {
      return 'unknown'
    }
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <div className="bg-white shadow-sm rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {showScheduleOptions ? 'Schedule Notification' : 'Compose Notification'}
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                {showScheduleOptions 
                  ? 'Create a new scheduled notification for your users'
                  : 'Create and send a new push notification'}
              </p>
            </div>
            {environment === 'production' && (
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                <div className="flex">
                  <div className="ml-3">
                    <p className="text-sm text-yellow-700">
                      You are in production mode. This notification will be sent to real users.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Suggestions */}
          {getSuggestions().length > 0 && (
            <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <SparklesIcon className="h-5 w-5 text-blue-500 mr-2" />
                  <h3 className="text-sm font-medium text-blue-800">Suggestions to improve your notification</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSuggestions(!showSuggestions)}
                  className="text-blue-600 hover:text-blue-500"
                >
                  {showSuggestions ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {showSuggestions && (
                <ul className="mt-2 space-y-1">
                  {getSuggestions().map((suggestion, index) => (
                    <li key={index} className="text-sm text-blue-700 flex items-center">
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2"></div>
                      {suggestion}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Template Section */}
            <div className="bg-gray-50 rounded-lg p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-gray-900 flex items-center">
                  <DocumentDuplicateIcon className="h-5 w-5 mr-2 text-gray-400" />
                  Template
                </h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label htmlFor="template" className="compose-label">
                    Select Template
                  </label>
                  <select
                    id="template"
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="compose-select"
                  >
                    <option value="">No template</option>
                    {templates.map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTemplate && (
                  <div className="grid grid-cols-2 gap-4">
                    {selectedTemplate.variables.map(variable => (
                      <div key={variable}>
                        <label htmlFor={variable} className="compose-label">
                          {variable.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </label>
                        <input
                          type="text"
                          id={variable}
                          value={templateVariables[variable] || ''}
                          onChange={(e) => setTemplateVariables(prev => ({
                            ...prev,
                            [variable]: e.target.value
                          }))}
                          className="compose-input"
                          placeholder={`Enter ${variable.replace(/_/g, ' ')}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Job URL Section */}
            <div className="bg-gray-50 rounded-lg p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-gray-900 flex items-center">
                  <GlobeAltIcon className="h-5 w-5 mr-2 text-gray-400" />
                  Auto-fill from URL
                </h2>
                <button
                  type="button"
                  onClick={() => setShowJobSection(!showJobSection)}
                  className="text-sm text-indigo-600 hover:text-indigo-500"
                >
                  {showJobSection ? 'Hide' : 'Show'} URL fetcher
                </button>
              </div>
              
              {showJobSection && (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="jobUrl" className="block text-sm font-medium text-gray-700">
                      Paste URL (blog, job post, article, etc.)
                    </label>
                    <div className="mt-1 flex rounded-md shadow-sm">
                      <input
                        type="url"
                        id="jobUrl"
                        value={jobUrl}
                        onChange={(e) => setJobUrl(e.target.value)}
                        className="flex-1 block w-full px-4 py-2 rounded-l-md border border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:ring-1 sm:text-sm"
                        placeholder="https://example.com/blog-post or https://linkedin.com/jobs/view/123"
                      />
                      <button
                        type="button"
                        onClick={fetchJobDetails}
                        disabled={isFetchingJob || !jobUrl.trim()}
                        className="inline-flex items-center px-4 py-2 border border-l-0 border-gray-300 rounded-r-md bg-gray-50 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:border-indigo-500 focus:ring-indigo-500 focus:ring-1 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isFetchingJob ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600 mr-2"></div>
                            Fetching...
                          </>
                        ) : (
                          'Fetch Details'
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-sm text-gray-500">
                      Paste any URL and we'll automatically extract the title and description to fill your notification.
                    </p>
                  </div>
                  
                  {jobUrl && (
                    <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                      <div className="flex">
                        <div className="flex-shrink-0">
                          <LinkIcon className="h-5 w-5 text-blue-400" />
                        </div>
                        <div className="ml-3">
                          <h3 className="text-sm font-medium text-blue-800">
                            URL Preview
                          </h3>
                          <div className="mt-2 text-sm text-blue-700">
                            <p className="break-all">{jobUrl}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Content Section */}
            <div className="bg-gray-50 rounded-lg p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-gray-900">Notification Content</h2>
                <button
                  type="button"
                  onClick={() => setShowPreview(!showPreview)}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  {showPreview ? <EyeSlashIcon className="h-4 w-4 mr-1" /> : <EyeIcon className="h-4 w-4 mr-1" />}
                  {showPreview ? 'Hide Preview' : 'Show Preview'}
                </button>
              </div>

              {/* Live Preview */}
              {showPreview && (title || message) && (
                <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                  
                  {/* Project-styled notification preview */}
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Live Preview</h4>
                    <div 
                      className="rounded-xl shadow-lg min-w-[220px] max-w-[300px] p-3 flex items-start gap-3 relative pointer-events-auto w-fit"
                      style={{ 
                        background: projectUISettings.backgroundColor, 
                        border: `2px solid ${projectUISettings.borderColor}` 
                      }}
                    >
                      <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden text-xl bg-yellow-100">
                        {(logoUrl || projectUISettings.defaultIconUrl) ? (
                          <img 
                            src={logoUrl || projectUISettings.defaultIconUrl} 
                            alt="icon" 
                            className="w-8 h-8 object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="#fbbf24" className="w-6 h-6">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 17.25v.008m-6.938-2.978A9 9 0 1112 21a9 9 0 01-6.938-6.728zm13.856 0A7.5 7.5 0 003.75 14.25m8.25-6v3.75m0 0h.008v.008H12V12z" />
                          </svg>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold text-sm" style={{ color: projectUISettings.textColor }}>
                          {title || 'Notification Title'}
                        </div>
                        <div className="opacity-80 text-xs mt-1" style={{ color: projectUISettings.textColor }}>
                          {message || 'Notification message will appear here...'}
                        </div>
                        {imageUrl && (
                          <img src={imageUrl} alt="main" className="w-full max-h-32 object-cover rounded mt-2" />
                        )}
                      </div>
                      <button 
                        type="button"
                        className="absolute top-2 right-2 bg-none border-none text-lg opacity-40 cursor-pointer" 
                        style={{ color: projectUISettings.textColor, lineHeight: 1 }}
                      >
                        ×
                      </button>
                    </div>
                    <div className="mt-2 text-xs text-gray-500">
                      <span className="mr-3"><b>Position:</b> {projectUISettings.placement}</span>
                      <span className="mr-3"><b>Background:</b> {projectUISettings.backgroundColor}</span>
                      <span><b>Text:</b> {projectUISettings.textColor}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                      Title <span className="text-red-500">*</span>
                    </label>
                    <span className={`text-xs ${title.length > 50 ? 'text-red-500' : 'text-gray-500'}`}>
                      {title.length}/50
                    </span>
                  </div>
                  <input
                    type="text"
                    id="title"
                    value={title}
                    onChange={(e) => handleTyping(setTitle, e.target.value)}
                    className={`mt-1 block w-full px-4 py-2 rounded-md border shadow-sm focus:ring-1 sm:text-sm transition-all duration-200 ${
                      isTyping ? 'border-blue-300 ring-blue-500' : 'border-gray-300 focus:border-indigo-500 focus:ring-indigo-500'
                    } ${title.length > 50 ? 'border-red-300' : ''}`}
                    placeholder="Enter notification title"
                    maxLength={50}
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="message" className="block text-sm font-medium text-gray-700">
                      Message <span className="text-red-500">*</span>
                    </label>
                    <span className={`text-xs ${message.length > 200 ? 'text-red-500' : 'text-gray-500'}`}>
                      {message.length}/200
                    </span>
                  </div>
                  <textarea
                    id="message"
                    value={message}
                    onChange={(e) => handleTyping(setMessage, e.target.value)}
                    rows={4}
                    className={`mt-1 block w-full px-4 py-2 rounded-md border shadow-sm focus:ring-1 sm:text-sm transition-all duration-200 ${
                      isTyping ? 'border-blue-300 ring-blue-500' : 'border-gray-300 focus:border-indigo-500 focus:ring-indigo-500'
                    } ${message.length > 200 ? 'border-red-300' : ''}`}
                    placeholder="Enter notification message"
                    maxLength={200}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="imageUrl" className="block text-sm font-medium text-gray-700 flex items-center">
                    <PhotoIcon className="h-5 w-5 mr-2 text-gray-400" />
                    Image URL
                  </label>
                  <input
                    type="url"
                    id="imageUrl"
                    value={imageUrl}
                    onChange={(e) => handleTyping(setImageUrl, e.target.value)}
                    className={`mt-1 block w-full px-4 py-2 rounded-md border shadow-sm focus:ring-1 sm:text-sm transition-all duration-200 ${
                      isTyping ? 'border-blue-300 ring-blue-500' : 'border-gray-300 focus:border-indigo-500 focus:ring-indigo-500'
                    }`}
                    placeholder="https://example.com/image.jpg"
                  />
                  {imageUrl && (
                    <div className="mt-2 flex items-center space-x-2">
                      <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center">
                        <PhotoIcon className="h-4 w-4 text-gray-400" />
                      </div>
                      <span className="text-xs text-gray-500">Image will be displayed in notification</span>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="deepLink" className="block text-sm font-medium text-gray-700 flex items-center">
                    <LinkIcon className="h-5 w-5 mr-2 text-gray-400" />
                    Deep Link
                  </label>
                  <input
                    type="url"
                    id="deepLink"
                    value={deepLink}
                    onChange={(e) => handleTyping(setDeepLink, e.target.value)}
                    className={`mt-1 block w-full px-4 py-2 rounded-md border shadow-sm focus:ring-1 sm:text-sm transition-all duration-200 ${
                      isTyping ? 'border-blue-300 ring-blue-500' : 'border-gray-300 focus:border-indigo-500 focus:ring-indigo-500'
                    }`}
                    placeholder="myapp://path/to/screen"
                  />
                  {deepLink && (
                    <div className="mt-2 flex items-center space-x-2">
                      <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center">
                        <LinkIcon className="h-4 w-4 text-gray-400" />
                      </div>
                      <span className="text-xs text-gray-500">Tapping notification will open this link</span>
                    </div>
                  )}
                </div>

                {showScheduleOptions && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="date" className="block text-sm font-medium text-gray-700">
                          Date
                        </label>
                        <input
                          type="date"
                          id="date"
                          min={minDate}
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="time" className="block text-sm font-medium text-gray-700">
                          Time
                        </label>
                        <input
                          type="time"
                          id="time"
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          id="recurring"
                          checked={isRecurring}
                          onChange={(e) => setIsRecurring(e.target.checked)}
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <label htmlFor="recurring" className="text-sm font-medium text-gray-700">
                          Make this a recurring notification
                        </label>
                      </div>

                      {isRecurring && (
                        <div className="mt-3">
                          <label htmlFor="interval" className="block text-sm font-medium text-gray-700">
                            Repeat Interval
                          </label>
                          <select
                            id="interval"
                            value={recurringInterval}
                            onChange={(e) => setRecurringInterval(e.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                          >
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Targeting Section */}
            <div className="bg-gray-50 rounded-lg p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-gray-900 flex items-center">
                  <UsersIcon className="h-5 w-5 mr-2 text-gray-400" />
                  Target Audience
                </h2>
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <ChartBarIcon className="h-4 w-4" />
                  <span>Estimated reach: {selectedTags.length > 0 ? 'Targeted' : 'All users'}</span>
                </div>
              </div>
              
              {/* Tags Section */}
              {/* <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 flex items-center">
                    <TagIcon className="h-5 w-5 mr-2 text-gray-400" />
                    Tags
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {availableTags.map(tag => (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleTagChange(tag.id)}
                        className={`inline-flex items-center px-3 py-1 rounded-full text-sm transition-all duration-200 hover:scale-105 ${
                          selectedTags.includes(tag.id)
                            ? 'bg-indigo-100 text-indigo-800 ring-2 ring-indigo-200'
                            : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                        }`}
                      >
                        {tag.name}
                        <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${
                          selectedTags.includes(tag.id)
                            ? 'bg-indigo-200 text-indigo-700'
                            : 'bg-gray-200 text-gray-600'
                        }`}>
                          {tag.count.toLocaleString()}
                        </span>
                      </button>
                    ))}
                  </div>
                  {selectedTags.length > 0 && (
                    <div className="mt-3 p-3 bg-indigo-50 rounded-lg">
                      <div className="flex items-center text-sm text-indigo-700">
                        <CheckCircleIcon className="h-4 w-4 mr-2" />
                        <span>Targeting {selectedTags.length} tag{selectedTags.length > 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div> */}

              {/* Existing targeting options */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <label htmlFor="platform" className="block text-sm font-medium text-gray-700">
                    Platform
                  </label>
                  <select
                    id="platform"
                    value={targeting.platform}
                    onChange={(e) => setTargeting({ ...targeting, platform: e.target.value as any })}
                    className="mt-1 block w-full px-4 py-2 rounded-md border border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:ring-1 sm:text-sm transition-all duration-200"
                  >
                    <option value="all">All Platforms</option>
                    <option value="ios">iOS</option>
                    <option value="android">Android</option>
                    <option value="web">Web</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="segment" className="block text-sm font-medium text-gray-700">
                    User Segment
                  </label>
                  <select
                    id="segment"
                    value={targeting.segment}
                    onChange={(e) => setTargeting({ ...targeting, segment: e.target.value as any })}
                    className="mt-1 block w-full px-4 py-2 rounded-md border border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:ring-1 sm:text-sm transition-all duration-200"
                  >
                    <option value="all">All Users</option>
                    <option value="active">Active Users</option>
                    <option value="inactive">Inactive Users</option>
                    <option value="new">New Users</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="language" className="block text-sm font-medium text-gray-700">
                    Language
                  </label>
                  <select
                    id="language"
                    value={targeting.language}
                    onChange={(e) => setTargeting({ ...targeting, language: e.target.value as any })}
                    className="mt-1 block w-full px-4 py-2 rounded-md border border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:ring-1 sm:text-sm transition-all duration-200"
                  >
                    <option value="all">All Languages</option>
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-4 pt-6">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !title.trim() || !message.trim()}
                className={`inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200 ${
                  loading || !title.trim() || !message.trim()
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-indigo-600 hover:bg-indigo-700 hover:scale-105'
                }`}
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Sending...
                  </>
                ) : (
                  <>
                    <PaperAirplaneIcon className="h-4 w-4 mr-2" />
                    {showScheduleOptions ? 'Schedule Notification' : 'Send Notification'}
                  </>
                )}
              </button>
            </div>

            {/* Form validation feedback */}
            {(!title.trim() || !message.trim()) && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-center text-sm text-yellow-700">
                  <ClockIcon className="h-4 w-4 mr-2" />
                  <span>Please fill in all required fields to send the notification</span>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
} 