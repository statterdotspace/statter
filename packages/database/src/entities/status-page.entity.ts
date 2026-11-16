import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { WorkspaceOrm } from './workspace.entity';
import { UserOrm } from './user.entity';
import { StatusPageGroupOrm } from './status-page-group.entity';
import { StatusPageComponentOrm } from './status-page-component.entity';
import {
  StatusPageDomainStatus,
  StatusPageLayout,
  StatusPageTheme,
  StatusPageVisibility,
} from './enums';

@Entity('status_pages')
@Unique(['workspaceId', 'slug'])
export class StatusPageOrm {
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

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  /**
   * Public identifier. Globally unique because it addresses the page on the
   * shared host (`/status/<slug>`), not just within its workspace.
   */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  slug!: string;

  /** Headline shown above the component list, e.g. "Acme API status". */
  @Column({ type: 'varchar', length: 255, nullable: true })
  headline!: string | null;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Unpublished pages 404 for visitors but stay editable in the dashboard. */
  @Column({ name: 'is_published', type: 'boolean', default: false })
  isPublished!: boolean;

  // ---------------------------------------------------------------------------
  // Custom domain (Business+)
  // ---------------------------------------------------------------------------

  /** Customer-owned hostname, e.g. `status.acme.com`. */
  @Index({ unique: true, where: '"custom_domain" IS NOT NULL' })
  @Column({ name: 'custom_domain', type: 'varchar', length: 255, nullable: true })
  customDomain!: string | null;

  @Column({
    name: 'domain_status',
    type: 'enum',
    enum: StatusPageDomainStatus,
    default: StatusPageDomainStatus.NONE,
  })
  domainStatus!: StatusPageDomainStatus;

  /**
   * Random token the customer publishes as a TXT record at
   * `_statter-challenge.<domain>` so we can prove they control the domain.
   */
  @Column({ name: 'domain_verification_token', type: 'varchar', length: 128, nullable: true })
  domainVerificationToken!: string | null;

  @Column({ name: 'domain_verified_at', type: 'timestamptz', nullable: true })
  domainVerifiedAt!: Date | null;

  @Column({ name: 'domain_last_checked_at', type: 'timestamptz', nullable: true })
  domainLastCheckedAt!: Date | null;

  /** Human-readable reason the last verification attempt failed. */
  @Column({ name: 'domain_error', type: 'text', nullable: true })
  domainError!: string | null;

  // ---------------------------------------------------------------------------
  // Branding (logo/favicon/colours are Enterprise; layout+theme are Premium+)
  // ---------------------------------------------------------------------------

  @Column({ name: 'logo_url', type: 'varchar', length: 512, nullable: true })
  logoUrl!: string | null;

  @Column({ name: 'favicon_url', type: 'varchar', length: 512, nullable: true })
  faviconUrl!: string | null;

  /** Primary brand colour as `#rrggbb`; drives links, badges and the header. */
  @Column({ name: 'brand_color', type: 'varchar', length: 9, nullable: true })
  brandColor!: string | null;

  /** Colour used for the "all systems operational" state. */
  @Column({ name: 'accent_color', type: 'varchar', length: 9, nullable: true })
  accentColor!: string | null;

  @Column({ type: 'enum', enum: StatusPageLayout, default: StatusPageLayout.SIMPLE })
  layout!: StatusPageLayout;

  @Column({
    name: 'default_theme',
    type: 'enum',
    enum: StatusPageTheme,
    default: StatusPageTheme.SYSTEM,
  })
  defaultTheme!: StatusPageTheme;

  /** When false the visitor is locked to {@link defaultTheme}. */
  @Column({ name: 'theme_toggle_enabled', type: 'boolean', default: true })
  themeToggleEnabled!: boolean;

  /** Raw CSS appended to the public page (Enterprise only, sanitised on write). */
  @Column({ name: 'custom_css', type: 'text', nullable: true })
  customCss!: string | null;

  /** Enterprise white-label: drop the "Powered by Statter" footer. */
  @Column({ name: 'hide_branding', type: 'boolean', default: false })
  hideBranding!: boolean;

  // ---------------------------------------------------------------------------
  // Access control (Business+)
  // ---------------------------------------------------------------------------

  @Column({ type: 'enum', enum: StatusPageVisibility, default: StatusPageVisibility.PUBLIC })
  visibility!: StatusPageVisibility;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true })
  passwordHash!: string | null;

  /** CIDR blocks or plain IPs allowed to load the page. */
  @Column({ name: 'ip_allowlist', type: 'text', array: true, nullable: true })
  ipAllowlist!: string[] | null;

  // ---------------------------------------------------------------------------
  // Display options
  // ---------------------------------------------------------------------------

  /** Days of uptime history rendered publicly; clamped to the plan's ceiling. */
  @Column({ name: 'history_days', type: 'int', default: 90 })
  historyDays!: number;

  @Column({ name: 'show_uptime_pct', type: 'boolean', default: true })
  showUptimePct!: boolean;

  @Column({ name: 'show_latency_chart', type: 'boolean', default: false })
  showLatencyChart!: boolean;

  /** IANA timezone dates are rendered in, e.g. `Europe/Kyiv`. */
  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone!: string;

  @Column({ name: 'support_url', type: 'varchar', length: 512, nullable: true })
  supportUrl!: string | null;

  @Column({ name: 'contact_email', type: 'varchar', length: 255, nullable: true })
  contactEmail!: string | null;

  /** Master switch for the subscribe widget on the public page. */
  @Column({ name: 'subscriptions_enabled', type: 'boolean', default: true })
  subscriptionsEnabled!: boolean;

  @OneToMany(() => StatusPageGroupOrm, (group) => group.statusPage)
  groups!: StatusPageGroupOrm[];

  @OneToMany(() => StatusPageComponentOrm, (component) => component.statusPage)
  components!: StatusPageComponentOrm[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date | null;
}
