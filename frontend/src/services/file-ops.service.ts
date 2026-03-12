import { apiService } from './api.service';
import { ImportTokensResponseDto, ExportTokensDto } from '../types/file-ops';
import { AxiosProgressEvent } from 'axios';

export interface ChunkUploadProgress {
  chunkIndex: number;
  totalChunks: number;
  loaded: number;
  total: number;
  percentage: number;
}

export interface ImportJobStatus {
  id: string;
  status: string;
  progress?: number;
  result?: ImportTokensResponseDto;
  error?: string;
}

export class FileOpsService {
  private static readonly CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks

  /**
   * Import tokens from CSV file using chunked upload for large files
   */
  static async importTokensChunked(
    projectId: string,
    file: File,
    onProgress?: (progress: ChunkUploadProgress) => void,
    vapidPublicKey?: string,
    vapidPrivateKey?: string,
    tags?: string[],
    email?: string
  ): Promise<{ jobId: string; message: string }> {
    // Generate unique upload ID
    const uploadId = crypto.randomUUID();
    const totalChunks = Math.ceil(file.size / this.CHUNK_SIZE);

    // Upload chunks
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const start = chunkIndex * this.CHUNK_SIZE;
      const end = Math.min(start + this.CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      const formData = new FormData();
      formData.append('chunk', chunk);
      formData.append('uploadId', uploadId);
      formData.append('chunkIndex', chunkIndex.toString());
      formData.append('totalChunks', totalChunks.toString());
      formData.append('fileName', file.name);
      formData.append('fileSizeMB', (file.size / (1024 * 1024)).toString()); // Convert bytes to MB

      await apiService.post(
        `/file-ops/${projectId}/tokens/import-chunk`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          onUploadProgress: (progressEvent) => {
            if (onProgress) {
              onProgress({
                chunkIndex,
                totalChunks,
                loaded: progressEvent.loaded,
                total: progressEvent.total || 0,
                percentage: progressEvent.total 
                  ? Math.round((progressEvent.loaded * 100) / progressEvent.total)
                  : 0
              });
            }
          },
        }
      );
    }

    // Finalize upload
    const finalizeResponse = await apiService.post<{data: { jobId: string; message: string }}>(
      `/file-ops/${projectId}/tokens/import-finalize`,
      {
        uploadId,
        totalChunks,
        vapidPublicKey,
        vapidPrivateKey,
        fileName: file.name,
        fileSizeMB: file.size / (1024 * 1024), // Convert bytes to MB
        tags,
        email,
      }
    );

    return finalizeResponse.data.data;
  }

  /**
   * Check import job status
   */
  static async getImportJobStatus(
    projectId: string,
    jobId: string
  ): Promise<ImportJobStatus> {
    const response = await apiService.get<{data: ImportJobStatus}>(
      `/file-ops/${projectId}/tokens/import-status/${jobId}`
    );
    return response.data.data;
  }

  /**
   * Import tokens from CSV file (now always background processing)
   */
  static async importTokens(
    projectId: string,
    file: File,
    onProgress?: (progress: AxiosProgressEvent) => void,
    vapidPublicKey?: string,
    vapidPrivateKey?: string,
    tags?: string[],
    email?: string
  ): Promise<{ jobId: string; message: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (vapidPublicKey) formData.append('vapidPublicKey', vapidPublicKey);
    if (vapidPrivateKey) formData.append('vapidPrivateKey', vapidPrivateKey);
    if (tags && tags.length > 0) formData.append('tags', JSON.stringify(tags));
    if (email) formData.append('email', email);

    const response = await apiService.post<{data: { jobId: string; message: string }}>(
      `/file-ops/${projectId}/tokens/import`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: onProgress,
      }
    );

    return response.data.data;
  }

  /**
   * Export tokens to CSV or JSON
   */
  static async exportTokens(
    projectId: string,
    exportDto: ExportTokensDto
  ): Promise<Blob> {
    const queryParams = new URLSearchParams();
    
    if (exportDto.format) queryParams.append('format', exportDto.format);
    if (exportDto.tokenType) queryParams.append('tokenType', exportDto.tokenType);
    if (exportDto.subscriberStatus) queryParams.append('subscriberStatus', exportDto.subscriberStatus);
    if (exportDto.country) queryParams.append('country', exportDto.country);
    if (exportDto.platform) queryParams.append('platform', exportDto.platform);
    if (exportDto.browser) queryParams.append('browser', exportDto.browser);
    if (exportDto.os) queryParams.append('os', exportDto.os);
    if (exportDto.active !== undefined) queryParams.append('active', exportDto.active.toString());
    if (exportDto.startDate) queryParams.append('startDate', exportDto.startDate);
    if (exportDto.endDate) queryParams.append('endDate', exportDto.endDate);
    if (exportDto.includeDeviceInfo !== undefined) queryParams.append('includeDeviceInfo', exportDto.includeDeviceInfo.toString());
    if (exportDto.includeUsageHistory !== undefined) queryParams.append('includeUsageHistory', exportDto.includeUsageHistory.toString());

    try {
      const response = await apiService.get(
        `/file-ops/${projectId}/tokens/export?${queryParams}`,
        {
          responseType: 'blob',
        }
      );

      return response.data as Blob;
    } catch (error: any) {
      console.error('Export API error:', error);
      
      // If the response is a blob (error response), try to read it as text
      if (error.response?.data instanceof Blob) {
        try {
          const errorText = await error.response.data.text();
          console.error('Error response text:', errorText);
          
          // Try to parse as JSON
          try {
            const errorJson = JSON.parse(errorText);
            throw new Error(errorJson.message || errorJson.error || 'Export failed');
          } catch {
            // If not JSON, use the text as error message
            throw new Error(errorText || 'Export failed');
          }
        } catch (blobError) {
          console.error('Error reading blob:', blobError);
          throw new Error('Export failed - unable to read error details');
        }
      }
      
      // Handle other types of errors
      if (error.response?.status === 404) {
        throw new Error('Project not found');
      } else if (error.response?.status === 401) {
        throw new Error('Unauthorized - please log in again');
      } else if (error.response?.status === 403) {
        throw new Error('Access denied');
      } else if (error.response?.status >= 500) {
        throw new Error('Server error - please try again later');
      } else if (error.code === 'NETWORK_ERROR') {
        throw new Error('Network error - please check your connection');
      } else {
        throw new Error(error.message || 'Export failed');
      }
    }
  }

  /**
   * Download file with proper filename
   */
  static downloadFile(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  /**
   * Validate CSV file
   */
  static validateCSVFile(file: File): { isValid: boolean; error?: string } {
    // Check file type
    if (!file.type.includes('csv') && !file.name.endsWith('.csv')) {
      return { isValid: false, error: 'File must be a CSV file' };
    }

    // Check file size (1GB limit)
    const maxSize = 1024 * 1024 * 1024; // 1GB
    if (file.size > maxSize) {
      return { isValid: false, error: 'File size must be less than 1GB' };
    }

    // Check if file is empty
    if (file.size === 0) {
      return { isValid: false, error: 'File cannot be empty' };
    }

    return { isValid: true };
  }

  /**
   * Get sample CSV template
   */
  static getSampleCSV(): string {
    return `token,ip,country,state,browser_name,operating_system,platform,created_at,version,endpoint,p256dh,auth,url,active
d8FKwTvXTxqcHfi8B9oUYu:APA91bHy1AFemEW33M68zPnTnbJwjYORjPNlB5VXqztBMYUKztEtyu9e6c6ELI20dmvJTqovCAX9htGZaeqhbPtgRYh99-Q3sEx7w2hWuaforlchOzfzt68,49.43.162.248,India,Uttarakhand,Edge,Windows,Desktop,2025-04-04T09:48:23.000Z,2,https://wns2-pn1p.notify.windows.com/w/?token=...,BG0ylFLCbHPixAN19TwchurNgFCL8sv00uAAlo76jPGDqfYptoqkA_6DF5-WKs0-s6uyRBmcP8H5D6mrQhpsE90,4ygmPyjdb4APr6DdqxP7rg,https://example.com/,1`;
  }

  /**
   * Download sample CSV template
   */
  static downloadSampleCSV(): void {
    const csvContent = this.getSampleCSV();
    const blob = new Blob([csvContent], { type: 'text/csv' });
    this.downloadFile(blob, 'sample-tokens-template.csv');
  }
} 