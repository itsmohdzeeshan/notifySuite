import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('tags')
@Index(['name', 'projectId', 'tenantId'], { unique: true })
export class Tag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  tenantId: string;

  @Column()
  projectId: string;

  @Column({ nullable: true })
  description: string;

  @Column({ nullable: true })
  colorCode: string;

  @Column({ default: false })
  isSystem: boolean;

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any>;

  @Column({ type: 'int', default: 0 })
  subscriberCount: number;

  @Column({ type: 'timestamp', nullable: true })
  lastCountUpdate: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ default: 'sandbox' })
  environment: string;
}
