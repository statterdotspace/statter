export const INSTANCE_SETTINGS_CHANGED_EVENT = 'instance-settings.changed';

export interface InstanceSettingsChangedEvent {
  /** Hash of the new effective settings; never the values themselves. */
  fingerprint: string;
}
