import React, { useState, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { 
  CloudArrowUpIcon, 
  ArrowDownTrayIcon, 
  DocumentArrowDownIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  InformationCircleIcon,
  ClockIcon,
  TagIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { FileOpsService, ChunkUploadProgress, ImportJobStatus } from '../../services/file-ops.service';
import { TagService } from '../../services/tag.service';
import { ImportTokensResponseDto, ExportTokensDto, ChunkUploadProgress as ChunkProgressType } from '../../types/file-ops';
import { useToast } from '../../contexts/ToastContext';
import { useProject } from '../../contexts/ProjectContext';

interface ImportStatus {
  isImporting: boolean;
  isUploading: boolean;
  isProcessing: boolean;
  progress: { loaded: number; total: number; percentage: number };
  chunkProgress?: ChunkProgressType;
  jobId?: string;
  result?: ImportTokensResponseDto;
  error?: string;
}

interface Tag {
  id: string;
  name: string;
  description?: string;
  colorCode?: string;
}

export default function FileOps() {
  const { projectId } = useParams();
  const { environment } = useProject();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Import state
  const [importStatus, setImportStatus] = useState<ImportStatus>({
    isImporting: false,
    isUploading: false,
    isProcessing: false,
    progress: { loaded: 0, total: 0, percentage: 0 }
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  // VAPID key state
  const [vapidPublicKey, setVapidPublicKey] = useState('');
  const [vapidPrivateKey, setVapidPrivateKey] = useState('');
  
  // Email state
  const [email, setEmail] = useState('');
  
  // Tag state
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(false);
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  
  // Export state
  const [exportConfig, setExportConfig] = useState<ExportTokensDto>({
    format: 'csv',
    includeDeviceInfo: true,
    includeUsageHistory: false
  });
  const [isExporting, setIsExporting] = useState(false);

  // UI state
  const [activeTab, setActiveTab] = useState<'import' | 'export'>('import');

  // Job status polling
  useEffect(() => {
    let intervalId: NodeJS.Timeout;
    
    if (importStatus.jobId && importStatus.isProcessing) {
      intervalId = setInterval(async () => {
        try {
          const jobStatus = await FileOpsService.getImportJobStatus(projectId!, importStatus.jobId!);
          
          if (jobStatus.status === 'completed') {
            setImportStatus(prev => ({
              ...prev,
              isProcessing: false,
              isImporting: false,
              isUploading: false,
              progress: { loaded: 0, total: 0, percentage: 0 },
              chunkProgress: undefined,
              result: jobStatus.result
            }));
            
            showToast(
              `Import completed! ${jobStatus.result?.imported} imported, ${jobStatus.result?.updated} updated, ${jobStatus.result?.failed} failed`,
              'success'
            );
            
            // Reset file selection and form
            setSelectedFile(null);
            setTags([]);
            setTagInput('');
            setEmail('');
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          } else if (jobStatus.status === 'failed') {
            setImportStatus(prev => ({
              ...prev,
              isProcessing: false,
              isImporting: false,
              isUploading: false,
              progress: { loaded: 0, total: 0, percentage: 0 },
              chunkProgress: undefined,
              error: jobStatus.error || 'Import failed'
            }));
            
            showToast(`Import failed: ${jobStatus.error}`, 'error');
          }
        } catch (error) {
          console.error('Error checking job status:', error);
        }
      }, 2000); // Poll every 2 seconds
    }
    
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [importStatus.jobId, importStatus.isProcessing, projectId, showToast]);

  // Fetch available tags
  useEffect(() => {
    if (!projectId) return;
    
    const fetchTags = async () => {
      setIsLoadingTags(true);
      try {
        const response = await TagService.listTags(projectId, 1, 1000); // Get all tags
        console.log('TagService response:', response);
        console.log('Response data type:', typeof response.data);
        console.log('Response data:', response.data);
        
        // Ensure we have a proper array
        const tagsArray = Array.isArray(response.data) ? response.data : [];
        console.log('Tags array:', tagsArray);
        setAvailableTags(tagsArray);
      } catch (error) {
        console.error('Failed to fetch tags:', error);
        showToast('Failed to load available tags', 'error');
        setAvailableTags([]); // Set to empty array on error
      } finally {
        setIsLoadingTags(false);
      }
    };

    fetchTags();
  }, [projectId, showToast]);

  // Tag handling functions
  const handleAddTag = (tagName: string) => {
    const trimmedTag = tagName.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setTagInput('');
      setShowTagSuggestions(false);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleTagInputChange = (value: string) => {
    setTagInput(value);
    setShowTagSuggestions(value.length > 0);
  };

  const handleTagSuggestionClick = (tag: Tag) => {
    handleAddTag(tag.name);
  };

  const filteredTagSuggestions = Array.isArray(availableTags) ? availableTags.filter(tag => 
    tag.name.toLowerCase().includes(tagInput.toLowerCase()) && 
    !tags.includes(tag.name)
  ) : [];

  // Click outside handler for tag suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.tag-input-container')) {
        setShowTagSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = FileOpsService.validateCSVFile(file);
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid file', 'error');
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    const file = files[0];
    
    if (!file) return;

    const validation = FileOpsService.validateCSVFile(file);
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid file', 'error');
      return;
    }

    setSelectedFile(file);
    
    // Update the file input value
    if (fileInputRef.current) {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInputRef.current.files = dataTransfer.files;
    }
  };

  const handleImport = async () => {
    if (!selectedFile || !projectId) return;

    // VAPID key validation
    if ((!!vapidPublicKey && !vapidPrivateKey) || (!vapidPublicKey && !!vapidPrivateKey)) {
      showToast('Both VAPID public and private keys are required if either is provided.', 'error');
      return;
    }

    const isLargeFile = selectedFile.size > 10 * 1024 * 1024; // 10MB threshold

    setImportStatus({
      isImporting: true,
      isUploading: isLargeFile,
      isProcessing: false,
      progress: { loaded: 0, total: 0, percentage: 0 }
    });

    try {
      if (isLargeFile) {
        // Use chunked upload for large files
        const result = await FileOpsService.importTokensChunked(
          projectId,
          selectedFile,
          (chunkProgress) => {
            setImportStatus(prev => ({
              ...prev,
              chunkProgress,
              progress: {
                loaded: chunkProgress.loaded,
                total: chunkProgress.total,
                percentage: chunkProgress.percentage
              }
            }));
          },
          vapidPublicKey || undefined,
          vapidPrivateKey || undefined,
          tags.length > 0 ? tags : undefined,
          email || undefined
        );

        setImportStatus(prev => ({
          ...prev,
          isUploading: false,
          isProcessing: true,
          jobId: result.jobId
        }));

        showToast('File uploaded successfully. Processing in background...', 'success');
      } else {
        // Use direct upload for small files (now also background processing)
        const result = await FileOpsService.importTokens(
          projectId,
          selectedFile,
          (progressEvent) => {
            const percentage = progressEvent.total 
              ? Math.round((progressEvent.loaded * 100) / progressEvent.total)
              : 0;
            
            setImportStatus(prev => ({
              ...prev,
              progress: {
                loaded: progressEvent.loaded,
                total: progressEvent.total || 0,
                percentage
              }
            }));
          },
          vapidPublicKey || undefined,
          vapidPrivateKey || undefined,
          tags.length > 0 ? tags : undefined,
          email || undefined
        );

        setImportStatus(prev => ({
          ...prev,
          isUploading: false,
          isProcessing: true,
          jobId: result.jobId
        }));

        showToast('Import job started successfully. Processing in background...', 'success');
      }

      // Reset file selection
      setSelectedFile(null);
      setTags([]);
      setTagInput('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Import error details:', error);
      
      setImportStatus(prev => ({
        ...prev,
        isImporting: false,
        isUploading: false,
        isProcessing: false,
        error: error instanceof Error ? error.message : 'Import failed'
      }));
      
      const errorMessage = error instanceof Error ? error.message : 'Import failed';
      showToast(`Import failed: ${errorMessage}`, 'error');
    }
  };

  const handleExport = async () => {
    if (!projectId) return;

    setIsExporting(true);
    try {
      const blob = await FileOpsService.exportTokens(projectId, exportConfig);
      const filename = `tokens-export-${projectId}-${new Date().toISOString().split('T')[0]}.${exportConfig.format}`;
      FileOpsService.downloadFile(blob, filename);
      showToast('Export completed successfully', 'success');
    } catch (error) {
      console.error('Export error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Export failed';
      showToast(`Export failed: ${errorMessage}`, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadSampleTemplate = () => {
    FileOpsService.downloadSampleCSV();
    showToast('Sample template downloaded', 'success');
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getUploadStatusText = () => {
    if (importStatus.isUploading) {
      return 'Uploading file chunks...';
    } else if (importStatus.isProcessing) {
      return 'Processing in background...';
    } else if (importStatus.isImporting) {
      return 'Importing...';
    }
    return '';
  };

  const getProgressPercentage = () => {
    if (importStatus.chunkProgress) {
      // For chunked upload, calculate overall progress
      const chunkProgress = (importStatus.chunkProgress.chunkIndex + 1) / importStatus.chunkProgress.totalChunks;
      const chunkPercentage = importStatus.chunkProgress.percentage;
      return Math.min(Math.round((chunkProgress * 100) + (chunkPercentage / importStatus.chunkProgress.totalChunks)), 100);
    }
    return Math.min(importStatus.progress.percentage, 100);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-bold text-gray-900">File Operations</h1>
          <p className="mt-2 text-sm text-gray-700">
            Import and export subscriber tokens in bulk using CSV files
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('import')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'import'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Import Tokens
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'export'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Export Tokens
          </button>
        </nav>
      </div>

      {/* Import Tab */}
      {activeTab === 'import' && (
        <div className="mt-8">
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Import Tokens from CSV
              </h3>
              
              {/* VAPID Key Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    VAPID Public Key (optional)
                  </label>
                  <input
                    type="text"
                    value={vapidPublicKey}
                    onChange={e => setVapidPublicKey(e.target.value)}
                    placeholder="Paste VAPID public key for web-push..."
                    className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    VAPID Private Key (optional)
                  </label>
                  <input
                    type="text"
                    value={vapidPrivateKey}
                    onChange={e => setVapidPrivateKey(e.target.value)}
                    placeholder="Paste VAPID private key for web-push..."
                    className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="mb-4 text-xs text-gray-500">
                If provided, these VAPID keys will be used for all web-push tokens in this import (unless overridden per token).
              </div>
              
              {/* Email Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Default Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter default email for web-push subscriptions..."
                  className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                  autoComplete="email"
                />
                <div className="mt-1 text-xs text-gray-500">
                  This email will be used as the default mailto for web-push tokens that don't have an email in the CSV.
                </div>
              </div>
              
              {/* Tag Input */}
              <div className="mb-4 tag-input-container">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tags (optional)
                </label>
                <div className="relative">
                  <div className="flex flex-wrap gap-2 mb-2">
                    {tags.map((tag, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800"
                      >
                        <TagIcon className="h-3 w-3 mr-1" />
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-indigo-400 hover:bg-indigo-200 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <XMarkIcon className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={e => handleTagInputChange(e.target.value)}
                      onKeyPress={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (tagInput.trim()) {
                            handleAddTag(tagInput);
                          }
                        }
                      }}
                      placeholder={isLoadingTags ? "Loading tags..." : "Type to search tags or enter a new tag..."}
                      disabled={isLoadingTags}
                      className="flex-1 block border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2 disabled:bg-gray-100"
                    />
                    {showTagSuggestions && filteredTagSuggestions.length > 0 && (
                      <div className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto mt-1">
                        {filteredTagSuggestions.map((tag, index) => (
                          <div
                            key={tag.id}
                            className="px-3 py-2 cursor-pointer hover:bg-indigo-50 border-b border-gray-100 last:border-b-0"
                            onClick={() => handleTagSuggestionClick(tag)}
                          >
                            <div className="flex items-center">
                              <div 
                                className="w-3 h-3 rounded-full mr-2" 
                                style={{ backgroundColor: tag.colorCode || '#6366f1' }}
                              />
                              <span className="text-sm font-medium text-gray-900">{tag.name}</span>
                            </div>
                            {tag.description && (
                              <div className="text-xs text-gray-500 mt-1">{tag.description}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {showTagSuggestions && filteredTagSuggestions.length === 0 && tagInput.trim() && (
                      <div className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg mt-1">
                        <div className="px-3 py-2 text-sm text-gray-500">
                          Press Enter to create new tag "{tagInput}"
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-xs text-gray-500">
                  Tags will be applied to all imported subscribers. You can search existing tags or create new ones.
                </div>
              </div>
              
              {/* File Upload Area */}
              <div className="mt-4">
                {/* Production Environment Warning */}
                {environment === 'production' && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800">
                          Production Environment Active
                        </h3>
                        <div className="mt-2 text-sm text-red-700">
                          <p>
                            You are uploading to the <strong>PRODUCTION</strong> environment. 
                            This will affect real users. Please ensure:
                          </p>
                          <ul className="list-disc list-inside mt-1 space-y-1">
                            <li>Your CSV contains production data, not test data</li>
                            <li>All tokens are valid and active</li>
                            <li>You have verified the data before upload</li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div 
                  className={`flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors duration-200 ${
                    isDragOver 
                      ? 'border-indigo-400 bg-indigo-50' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className="space-y-1 text-center">
                    <CloudArrowUpIcon className={`mx-auto h-12 w-12 transition-colors duration-200 ${
                      isDragOver ? 'text-indigo-400' : 'text-gray-400'
                    }`} />
                    <div className="flex text-sm text-gray-600">
                      <label
                        htmlFor="file-upload"
                        className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500"
                      >
                        <span>Upload a CSV file</span>
                        <input
                          id="file-upload"
                          name="file-upload"
                          type="file"
                          accept=".csv"
                          className="sr-only"
                          ref={fileInputRef}
                          onChange={handleFileSelect}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-gray-500">
                      CSV up to 1GB (large files use chunked upload)
                    </p>
                  </div>
                </div>
              </div>

              {/* Selected File Info */}
              {selectedFile && (
                <div className="mt-4 p-4 bg-gray-50 rounded-md">
                  <div className="flex items-center">
                    <DocumentArrowDownIcon className="h-5 w-5 text-gray-400 mr-2" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                      <p className="text-sm text-gray-500">{formatFileSize(selectedFile.size)}</p>
                      {selectedFile.size > 10 * 1024 * 1024 && (
                        <p className="text-xs text-blue-600 mt-1">
                          Large file detected - will use chunked upload
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <XCircleIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Import Progress */}
              {(importStatus.isImporting || importStatus.isUploading || importStatus.isProcessing) && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
                    <span className="flex items-center">
                      {importStatus.isProcessing ? (
                        <ClockIcon className="h-4 w-4 mr-2 animate-pulse" />
                      ) : (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600 mr-2" />
                      )}
                      {getUploadStatusText()}
                    </span>
                    <span>{getProgressPercentage()}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${getProgressPercentage()}%` }}
                    />
                  </div>
                  {importStatus.chunkProgress && (
                    <p className="text-xs text-gray-500 mt-1">
                      Chunk {importStatus.chunkProgress.chunkIndex + 1} of {importStatus.chunkProgress.totalChunks}
                    </p>
                  )}
                </div>
              )}

              {/* Import Results */}
              {importStatus.result && (
                <div className="mt-4 p-4 bg-gray-50 rounded-md">
                  <h4 className="text-sm font-medium text-gray-900 mb-2">Import Results</h4>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">{importStatus.result.imported}</div>
                      <div className="text-gray-500">Imported</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">{importStatus.result.updated}</div>
                      <div className="text-gray-500">Updated</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-red-600">{importStatus.result.failed}</div>
                      <div className="text-gray-500">Failed</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">{importStatus.result.subscribersCreated}</div>
                      <div className="text-gray-500">Subscribers Created</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">{importStatus.result.duplicates || 0}</div>
                      <div className="text-gray-500">Duplicates Skipped</div>
                    </div>
                  </div>
                  
                  <div className="mt-4 text-center">
                    <div className="text-sm text-gray-600">
                      Total rows processed: <span className="font-medium">{importStatus.result.total}</span>
                    </div>
                  </div>
                  
                  {(importStatus.result?.errors?.length || 0) > 0 && (
                    <div className="mt-4">
                      <h5 className="text-sm font-medium text-gray-900 mb-2">Errors ({importStatus.result?.errors?.length || 0})</h5>
                      <div className="max-h-32 overflow-y-auto">
                        {(importStatus.result?.errors || []).slice(0, 5).map((error, index) => (
                          <div key={index} className="text-sm text-red-600 mb-1">
                            {error}
                          </div>
                        ))}
                        {(importStatus.result?.errors?.length || 0) > 5 && (
                          <div className="text-sm text-gray-500">
                            ... and {(importStatus.result?.errors?.length || 0) - 5} more errors
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Import Error */}
              {importStatus.error && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
                  <div className="flex">
                    <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-red-800">Import failed</h3>
                      <div className="mt-2 text-sm text-red-700">{importStatus.error}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleImport}
                  disabled={!selectedFile || importStatus.isImporting || importStatus.isUploading || importStatus.isProcessing}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {(importStatus.isImporting || importStatus.isUploading || importStatus.isProcessing) ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      {importStatus.isProcessing ? 'Processing in background...' : 'Importing...'}
                    </>
                  ) : (
                    <>
                      <CloudArrowUpIcon className="h-4 w-4 mr-2" />
                      Import Tokens
                    </>
                  )}
                </button>
                
                <button
                  onClick={downloadSampleTemplate}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
                  Download Sample Template
                </button>
              </div>
            </div>
          </div>

          {/* CSV Format Information */}
          <div className="mt-6 bg-blue-50 border border-blue-200 rounded-md p-4">
            <div className="flex">
              <InformationCircleIcon className="h-5 w-5 text-blue-400" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">CSV Format Requirements</h3>
                <div className="mt-2 text-sm text-blue-700">
                  <p className="mb-2">Your CSV file should include these columns:</p>
                  <code className="text-xs bg-blue-100 px-2 py-1 rounded">
                    token,ip,country,state,browser_name,operating_system,platform,created_at,version
                  </code>
                  <p className="mt-2 text-xs">
                    Only the <strong>token</strong> column is required. All other columns are optional.
                  </p>
                  <p className="mt-2 text-xs">
                    <strong>Large files (10MB+)</strong> are automatically processed using chunked upload and background processing.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Tab */}
      {activeTab === 'export' && (
        <div className="mt-8">
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Export Tokens
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Basic Settings */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-4">Export Settings</h4>
                  
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Format
                      </label>
                      <select
                        value={exportConfig.format}
                        onChange={(e) => setExportConfig(prev => ({ ...prev, format: e.target.value as 'csv' | 'json' }))}
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      >
                        <option value="csv">CSV</option>
                        <option value="json">JSON</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Token Type
                      </label>
                      <select
                        value={exportConfig.tokenType || ''}
                        onChange={(e) => setExportConfig(prev => ({ ...prev, tokenType: e.target.value as any || undefined }))}
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      >
                        <option value="">All Types</option>
                        <option value="fcm">FCM</option>
                        <option value="apns">APNS</option>
                        <option value="web_push">Web Push</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Subscriber Status
                      </label>
                      <select
                        value={exportConfig.subscriberStatus || ''}
                        onChange={(e) => setExportConfig(prev => ({ ...prev, subscriberStatus: e.target.value as any || undefined }))}
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      >
                        <option value="">All Statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Filters */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-4">Filters</h4>
                  
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Country
                      </label>
                      <input
                        type="text"
                        value={exportConfig.country || ''}
                        onChange={(e) => setExportConfig(prev => ({ ...prev, country: e.target.value || undefined }))}
                        placeholder="Filter by country"
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Platform
                      </label>
                      <input
                        type="text"
                        value={exportConfig.platform || ''}
                        onChange={(e) => setExportConfig(prev => ({ 
                          ...prev, 
                          platform: (e.target.value as 'desktop' | 'mobile' | 'tablet') || undefined 
                        }))}
                        placeholder="Filter by platform"
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Browser
                      </label>
                      <input
                        type="text"
                        value={exportConfig.browser || ''}
                        onChange={(e) => setExportConfig(prev => ({ ...prev, browser: e.target.value || undefined }))}
                        placeholder="Filter by browser"
                        className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Date Range */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={exportConfig.startDate || ''}
                    onChange={(e) => setExportConfig(prev => ({ ...prev, startDate: e.target.value || undefined }))}
                    className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={exportConfig.endDate || ''}
                    onChange={(e) => setExportConfig(prev => ({ ...prev, endDate: e.target.value || undefined }))}
                    className="block w-full border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm px-3 py-2"
                  />
                </div>
              </div>

              {/* Options */}
              <div className="mt-8">
                <h4 className="text-sm font-medium text-gray-900 mb-4">Export Options</h4>
                
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      id="include-device-info"
                      type="checkbox"
                      checked={exportConfig.includeDeviceInfo}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, includeDeviceInfo: e.target.checked }))}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <label htmlFor="include-device-info" className="block text-sm text-gray-900">
                      Include device information (browser, OS, platform, etc.)
                    </label>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input
                      id="include-usage-history"
                      type="checkbox"
                      checked={exportConfig.includeUsageHistory}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, includeUsageHistory: e.target.checked }))}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <label htmlFor="include-usage-history" className="block text-sm text-gray-900">
                      Include usage history (may increase file size significantly)
                    </label>
                  </div>
                </div>
              </div>

              {/* Export Button */}
              <div className="mt-8">
                <button
                  onClick={handleExport}
                  disabled={isExporting}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExporting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
                      Export Tokens
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 