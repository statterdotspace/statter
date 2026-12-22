import type { LucideIcon } from 'lucide-react';

/** A sidebar entry contributed by an enterprise module. */
export interface EnterpriseNavLink {
  name: string;
  /** Path segment after `/<workspaceSlug>`, without the leading slash. */
  segment: string;
  icon: LucideIcon;
  /** Name of the core menu item this link is inserted after. */
  after: string;
}

/** A selectable issue-tracker destination for a notification rule. */
export interface IssueTrackerTargetOption {
  id: string;
  label: string;
}

/**
 * Extension points the core UI exposes to `proprietary/`. The defaults render
 * nothing, so the core builds and runs without any enterprise slice.
 */
export interface EnterpriseSlots {
  navLinks: EnterpriseNavLink[];
  /** Always called (never conditionally), so it may use React hooks. */
  useIssueTrackerTargetOptions: () => { options: IssueTrackerTargetOption[] };
}
