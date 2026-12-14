import type { EditionState } from '@statter/utils';

const DEFAULT_STATE: EditionState = {
  edition: 'community',
  state: 'none',
  features: [],
  expiresAt: null,
  graceEndsAt: null,
};

let current: EditionState = DEFAULT_STATE;
let configuredHistoryDays: number | undefined;

/**
 * In-process holder of the self-hosted edition. Plan helpers are synchronous and
 * run from DTO transforms with no request, so they cannot await the database.
 * The only writer is the license `EditionStateRefresher`; read it only when
 * `isSelfHosted()`.
 */
export const getEditionState = (): EditionState => current;

export const setEditionState = (state: EditionState): void => {
  current = state;
};

/** `RETENTION_HISTORY_DAYS`, copied here by the refresher so sync helpers can read it. */
export const getConfiguredHistoryDays = (): number | undefined => configuredHistoryDays;

export const setConfiguredHistoryDays = (days: number | undefined): void => {
  configuredHistoryDays = days;
};

export const resetEditionState = (): void => {
  current = DEFAULT_STATE;
  configuredHistoryDays = undefined;
};
