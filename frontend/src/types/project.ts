export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
  apiKey: string;
  settings: {
    androidConfig?: {
      enabled: boolean;
      fcmKey?: string;
    };
    iosConfig?: {
      enabled: boolean;
      certificate?: File;
    };
    webConfig?: {
      enabled: boolean;
      vapidKey?: string;
    };
  };
}

export interface CreateProjectInput {
  name: string;
  description?: string;
} 