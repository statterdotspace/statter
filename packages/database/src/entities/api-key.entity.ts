import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserOrm } from './user.entity';
import { WorkspaceOrm } from './workspace.entity';
import { ApiKeyScope } from './enums';

/**
 * A workspace-scoped bearer token: what a CLI, a CI pipeline, an inbound
 * webhook or a heartbeat ping authenticates with instead of a browser session.
 *
 * Only the SHA-256 of the token is stored, so a leaked database row cannot be
 * replayed and a lost key can never be re-shown — it is displayed exactly once,
 * at creation. `prefix` is the non-secret head of the token, kept so the
 * dashboard can name the key a log line refers to.
 */
@Entity('api_keys')
export class ApiKeyOrm {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceOrm, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceOrm;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserOrm, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy?: UserOrm | null;

  /** What this key is for, e.g. "Deploy pipeline" or "Backup heartbeat". */
  @Column({ type: 'varchar', length: 255 })
  name!: string;

  /**
   * Non-secret head of the token (`stt_` plus eight characters). Unique, so it
   * identifies a key in logs and in the dashboard without revealing it.
   */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  prefix!: string;

  /** SHA-256 of the full token, hex encoded. The only copy we keep. */
  @Index({ unique: true })
  @Column({ name: 'token_hash', type: 'varchar', length: 64 })
  tokenHash!: string;

  /** Last four characters, shown as `stt_ab12cd34…wxyz` in the key list. */
  @Column({ name: 'last4', type: 'varchar', length: 4 })
  last4!: string;

  @Column({ type: 'text', array: true, default: () => `'{}'` })
  scopes!: ApiKeyScope[];

  /** Updated on use, at most once a minute, so an idle key is easy to spot. */
  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;

  /** Null means the key never expires. */
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  /**
   * Set when the key is revoked. The row stays so the dashboard can still show
   * that the key existed and when it stopped working.
   */
  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ name: 'revoked_by_id', type: 'uuid', nullable: true })
  revokedById!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
