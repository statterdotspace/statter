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

/**
 * Singleton row (id = 1): self-hosted instance settings (mail, OAuth, registration).
 * Columns ending in `_enc` hold secrets sealed with the integration keyring.
 */
@Entity('instance_settings')
@Check('CHK_instance_settings_singleton', '"id" = 1')
@Check('CHK_instance_settings_mail_driver', `"mail_driver" IN ('resend', 'smtp', 'log')`)
@Check('CHK_instance_settings_mail_smtp_port', '"mail_smtp_port" BETWEEN 1 AND 65535')
export class InstanceSettingsOrm {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id!: number;

  @Column({ name: 'registration_open', type: 'boolean', default: false })
  registrationOpen!: boolean;

  @Column({ name: 'mail_driver', type: 'varchar', length: 16, default: 'log' })
  mailDriver!: string;

  @Column({ name: 'mail_from_email', type: 'varchar', length: 254, nullable: true })
  mailFromEmail!: string | null;

  @Column({ name: 'mail_smtp_host', type: 'varchar', length: 255, nullable: true })
  mailSmtpHost!: string | null;

  @Column({ name: 'mail_smtp_port', type: 'int', default: 587 })
  mailSmtpPort!: number;

  @Column({ name: 'mail_smtp_secure', type: 'boolean', default: false })
  mailSmtpSecure!: boolean;

  @Column({ name: 'mail_smtp_require_tls', type: 'boolean', default: true })
  mailSmtpRequireTls!: boolean;

  @Column({ name: 'mail_smtp_user', type: 'varchar', length: 255, nullable: true })
  mailSmtpUser!: string | null;

  @Column({ name: 'mail_smtp_password_enc', type: 'text', nullable: true })
  mailSmtpPasswordEnc!: string | null;

  @Column({ name: 'mail_resend_api_key_enc', type: 'text', nullable: true })
  mailResendApiKeyEnc!: string | null;

  @Column({ name: 'oauth_google_enabled', type: 'boolean', default: false })
  oauthGoogleEnabled!: boolean;

  @Column({ name: 'oauth_google_client_id', type: 'varchar', length: 255, nullable: true })
  oauthGoogleClientId!: string | null;

  @Column({ name: 'oauth_google_client_secret_enc', type: 'text', nullable: true })
  oauthGoogleClientSecretEnc!: string | null;

  @Column({ name: 'oauth_google_redirect_uri', type: 'varchar', length: 2048, nullable: true })
  oauthGoogleRedirectUri!: string | null;

  @Column({ name: 'oauth_github_enabled', type: 'boolean', default: false })
  oauthGithubEnabled!: boolean;

  @Column({ name: 'oauth_github_client_id', type: 'varchar', length: 255, nullable: true })
  oauthGithubClientId!: string | null;

  @Column({ name: 'oauth_github_client_secret_enc', type: 'text', nullable: true })
  oauthGithubClientSecretEnc!: string | null;

  @Column({ name: 'oauth_github_redirect_uri', type: 'varchar', length: 2048, nullable: true })
  oauthGithubRedirectUri!: string | null;

  @Column({ name: 'updated_by_user_id', type: 'uuid', nullable: true })
  updatedByUserId!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'updated_by_user_id' })
  updatedByUser?: UserOrm | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
