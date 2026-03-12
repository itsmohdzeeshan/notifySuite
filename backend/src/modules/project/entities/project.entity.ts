import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Tenant } from '../../tenant/entities/tenant.entity';
import { ApiKey } from '../../api-keys/entities/api-key.entity';
import { Subscriber } from '../../subscriber/entities/subscriber.entity';

export enum ProjectStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  ARCHIVED = 'archived',
}

export enum ProjectType {
  MULTI_PLATFORM = 'multi_platform',
  WEB = 'web',
  ANDROID = 'android',
  IOS = 'ios',
}

interface InstallationProgress {
  sandbox: {
    script: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    serviceWorker: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    currentStep: number;
    completedSteps: string[];
  };
  production: {
    script: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    serviceWorker: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    currentStep: number;
    completedSteps: string[];
  };
}

interface DomainConfig {
  sandbox: string;
  production: string;
}

interface EnvironmentConfig {
  domain: string;
  installationProgress: {
    script: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    serviceWorker: {
      verified: boolean;
      lastVerifiedAt: string | null;
    };
    currentStep: number;
    completedSteps: string[];
  };
  // Firebase Configuration
  firebaseConfig: {
    apiKey?: string;
    authDomain?: string;
    projectId?: string;
    storageBucket?: string;
    messagingSenderId?: string;
    appId?: string;
  };
  // Firebase Admin credentials for this environment
  clientEmail?: string;
  privateKey?: string;
  databaseURL?: string;
  // WebPush Configuration (separate from Firebase)
  webPushConfig: {
    vapidPublicKey?: string;
    vapidPrivateKey?: string;
    enabled: boolean;
  };
  // Legacy field for backward compatibility
  vapidKey?: string;
}

@Entity('projects')
@Index(['tenant_id', 'status'])
@Index(['owner_id', 'status'])
@Index(['status', 'createdAt'])
@Index(['createdAt'])
@Index(['updatedAt'])
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: ProjectStatus,
    default: ProjectStatus.ACTIVE,
  })
  status: ProjectStatus;

  @Column('enum', {
    array: true,
    enum: ProjectType,
    default: [ProjectType.MULTI_PLATFORM],
  })
  types: ProjectType[];

  @Column({ type: 'jsonb', nullable: true })
  settings: {
    sandbox?: {
      notificationDefaults?: {
        icon?: string;
        clickAction?: string;
        badgeCount?: boolean;
        sound?: boolean;
        priority?: 'default' | 'high' | 'low';
      };
      deliveryRules?: {
        quietHours?: {
          enabled: boolean;
          start: string;
          end: string;
          timezone: string;
        };
        frequencyCapping?: {
          enabled: boolean;
          maxPerDay: number;
          maxPerWeek: number;
        };
      };
    };
    production?: {
      notificationDefaults?: {
        icon?: string;
        clickAction?: string;
        badgeCount?: boolean;
        sound?: boolean;
        priority?: 'default' | 'high' | 'low';
      };
      deliveryRules?: {
        quietHours?: {
          enabled: boolean;
          start: string;
          end: string;
          timezone: string;
        };
        frequencyCapping?: {
          enabled: boolean;
          maxPerDay: number;
          maxPerWeek: number;
        };
      };
    };
  };

  @Column({
    type: 'jsonb',
    default: {
      sandbox: {
        web: {
          enabled: true,
          vapidKey: '',
          origin: '',
        },
      },
      production: {
        web: {
          enabled: true,
          vapidKey: '',
          origin: '',
        },
      },
    },
  })
  platformConfig: {
    sandbox?: {
      android?: {
        enabled: boolean;
        fcmKey?: string;
        packageName?: string;
      };
      ios?: {
        enabled: boolean;
        certificate?: string;
        bundleId?: string;
        teamId?: string;
      };
      web?: {
        enabled: boolean;
        vapidKey?: string;
        origin?: string;
      };
    };
    production?: {
      android?: {
        enabled: boolean;
        fcmKey?: string;
        packageName?: string;
      };
      ios?: {
        enabled: boolean;
        certificate?: string;
        bundleId?: string;
        teamId?: string;
      };
      web?: {
        enabled: boolean;
        vapidKey?: string;
        origin?: string;
      };
    };
  };

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @Column()
  owner_id: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column()
  tenant_id: string;

  @OneToMany(() => ApiKey, (apiKey) => apiKey.project)
  apiKeys: ApiKey[];

  @OneToMany(() => Subscriber, (subscriber) => subscriber.project)
  subscribers: Subscriber[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @Column({ type: 'jsonb', nullable: true })
  domains: DomainConfig;

  @Column({
    type: 'jsonb',
    nullable: false,
    default: () => "'{}'",
  })
  domainConfig: {
    sandbox: EnvironmentConfig;
    production: EnvironmentConfig;
  };
}
