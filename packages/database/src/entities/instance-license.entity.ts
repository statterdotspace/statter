import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserOrm } from './user.entity';

/** Singleton row (id = 1): the license state of a self-hosted instance. */
@Entity('instance_license')
@Check('CHK_instance_license_singleton', '"id" = 1')
export class InstanceLicenseOrm {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id!: number;

  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId!: string;

  @Column({ name: 'license_token', type: 'text', nullable: true })
  licenseToken!: string | null;

  /** First 16 hex chars of sha256(token). */
  @Column({ name: 'license_fingerprint', type: 'varchar', length: 16, nullable: true })
  licenseFingerprint!: string | null;

  @Column({ name: 'activated_at', type: 'timestamptz', nullable: true })
  activatedAt!: Date | null;

  @Column({ name: 'activated_by_user_id', type: 'uuid', nullable: true })
  activatedByUserId!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'activated_by_user_id' })
  activatedByUser?: UserOrm | null;

  @Column({ name: 'last_validated_at', type: 'timestamptz', nullable: true })
  lastValidatedAt!: Date | null;

  /** Error code only, never a message. */
  @Column({ name: 'last_validation_error', type: 'varchar', length: 32, nullable: true })
  lastValidationError!: string | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
