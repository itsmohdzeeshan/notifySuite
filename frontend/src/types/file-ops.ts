export interface ImportTokenDto {
  token: string;
  ip?: string;
  country?: string;
  state?: string;
  browser_name?: string;
  operating_system?: string;
  platform?: string;
  created_at?: string;
  version?: string;
  endpoint?: string;
  p256dh?: string;
  auth?: string;
  url?: string;
  email?: string;
  active?: boolean;
}

export interface FileUploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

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

export interface ExportTokensDto {
  format?: 'csv' | 'json';
  tokenType?: 'fcm' | 'apns' | 'web_push';
  subscriberStatus?: 'active' | 'inactive';
  country?: string;
  platform?: 'desktop' | 'mobile' | 'tablet';
  browser?: string;
  os?: string;
  active?: boolean;
  startDate?: string;
  endDate?: string;
  includeDeviceInfo?: boolean;
  includeUsageHistory?: boolean;
}

export interface ImportTokensDto {
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  tokens: ImportTokenDto[];
}

export interface ImportTokensResponseDto {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  subscribersCreated: number;
  errors: string[];
  duplicates?: number;
} 