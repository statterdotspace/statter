import { Exclude, Expose, Transform } from 'class-transformer';
import {
  StatusPageDomainStatus,
  StatusPageLayout,
  StatusPageTheme,
  StatusPageVisibility,
} from '@statter/database';

@Exclude()
export class StatusPageResponseDto {
  @Expose() id!: string;
  @Expose() workspaceId!: string;
  @Expose() createdById!: string | null;
  @Expose() name!: string;
  @Expose() slug!: string;
  @Expose() headline!: string | null;
  @Expose() description!: string | null;
  @Expose() isPublished!: boolean;

  @Expose() customDomain!: string | null;
  @Expose() domainStatus!: StatusPageDomainStatus;
  @Expose() domainVerificationToken!: string | null;
  @Expose() domainVerifiedAt!: Date | null;
  @Expose() domainLastCheckedAt!: Date | null;
  @Expose() domainError!: string | null;

  @Expose() logoUrl!: string | null;
  @Expose() faviconUrl!: string | null;
  @Expose() brandColor!: string | null;
  @Expose() accentColor!: string | null;
  @Expose() layout!: StatusPageLayout;
  @Expose() defaultTheme!: StatusPageTheme;
  @Expose() themeToggleEnabled!: boolean;
  @Expose() customCss!: string | null;
  @Expose() hideBranding!: boolean;

  @Expose() visibility!: StatusPageVisibility;

  /**
   * The hash itself never leaves the server; the dashboard only needs to know
   * whether a password is currently set.
   */
  @Expose()
  @Transform(({ obj }) => Boolean((obj as { passwordHash?: string | null }).passwordHash))
  hasPassword!: boolean;

  @Expose() ipAllowlist!: string[] | null;

  @Expose() historyDays!: number;
  @Expose() showUptimePct!: boolean;
  @Expose() showLatencyChart!: boolean;
  @Expose() timezone!: string;
  @Expose() supportUrl!: string | null;
  @Expose() contactEmail!: string | null;
  @Expose() subscriptionsEnabled!: boolean;

  @Expose() createdAt!: Date;
  @Expose() updatedAt!: Date;
}
