import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Tenant } from '../../tenant/entities/tenant.entity';

@Entity('notification_usage')
export class NotificationUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Tenant)
  tenant: Tenant;

  @Column()
  tenantId: string;

  @Column()
  year: number;

  @Column()
  month: number;

  @Column({ default: 0 })
  subscriberCount: number;

  @Column({ default: 0 })
  count: number;

  @Column({ default: 0 })
  projectCount: number;

  //TODO: Remove nullable
  @Column({ default: 'sandbox', nullable: true })
  environment: 'sandbox' | 'production';

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
