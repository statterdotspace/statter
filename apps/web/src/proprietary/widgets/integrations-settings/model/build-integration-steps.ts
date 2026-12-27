// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { NotificationRule } from '@/entities/notification-rule';
import { pluralize, rulesForTarget } from '@/proprietary/entities/integration';
import type { IntegrationConnection, IntegrationTarget } from '@/proprietary/entities/integration';

export type IntegrationStepState = 'done' | 'todo' | 'warning';

/** What a step's button does; the guide maps it to a dialog, a scroll or a link. */
export type IntegrationStepAction =
  | { kind: 'connect' }
  | { kind: 'open_connection'; connectionId: string }
  | { kind: 'add_target'; connectionId: string }
  | { kind: 'routing_rules' };

export interface IntegrationStep {
  id: 'connect' | 'target' | 'route';
  title: string;
  /** What this step does, in one line. */
  caption: string;
  state: IntegrationStepState;
  /** Current state in numbers or words. */
  status: string;
  cta?: { label: string; action: IntegrationStepAction };
}

interface BuildIntegrationStepsParams {
  connections: IntegrationConnection[];
  targets: IntegrationTarget[];
  rules: NotificationRule[];
}

/**
 * The incident's path into a tracker as three setup steps — connect, pick a
 * target, route incidents to it — each with its state and the one thing to do
 * next. Only `active` connections count: a pending, expired or suspended one
 * files nothing.
 */
export const buildIntegrationSteps = ({
  connections,
  targets,
  rules,
}: BuildIntegrationStepsParams): IntegrationStep[] => {
  const active = connections.filter((connection) => connection.status === 'active');
  const broken = connections.find((connection) => connection.status === 'needs_reauth');
  const pending = connections.find((connection) => connection.status === 'pending_setup');
  const suspended = connections.some((connection) => connection.status === 'suspended');

  const connect: IntegrationStep = active.length
    ? {
        id: 'connect',
        title: 'Connect a tracker',
        caption: 'Statter gets permission to file issues',
        state: broken ? 'warning' : 'done',
        status: broken
          ? `${broken.name} needs reconnecting`
          : active.length === 1
            ? `${active[0]!.name} is connected`
            : `${pluralize(active.length, 'connection')}`,
        cta: broken
          ? {
              label: 'Fix connection',
              action: { kind: 'open_connection', connectionId: broken.id },
            }
          : undefined,
      }
    : broken
      ? {
          id: 'connect',
          title: 'Connect a tracker',
          caption: 'Statter gets permission to file issues',
          state: 'warning',
          status: `${broken.name} needs reconnecting`,
          cta: {
            label: 'Fix connection',
            action: { kind: 'open_connection', connectionId: broken.id },
          },
        }
      : pending
        ? {
            id: 'connect',
            title: 'Connect a tracker',
            caption: 'Statter gets permission to file issues',
            state: 'warning',
            status: 'Setup not finished',
            cta: {
              label: 'Finish setup',
              action: { kind: 'open_connection', connectionId: pending.id },
            },
          }
        : {
            id: 'connect',
            title: 'Connect a tracker',
            caption: 'Statter gets permission to file issues',
            state: suspended ? 'warning' : 'todo',
            status: suspended ? 'Suspended by your plan' : 'Nothing connected yet',
            cta: suspended
              ? undefined
              : { label: 'Connect a tracker', action: { kind: 'connect' } },
          };

  const activeIds = new Set(active.map((connection) => connection.id));
  const usable = targets.filter((target) => activeIds.has(target.connectionId));
  const enabled = usable.filter((target) => target.enabled);
  const firstActive = active[0];

  const target: IntegrationStep = enabled.length
    ? {
        id: 'target',
        title: 'Pick a target',
        caption: 'The repository or project issues go to',
        state: 'done',
        status: pluralize(enabled.length, 'target'),
      }
    : {
        id: 'target',
        title: 'Pick a target',
        caption: 'The repository or project issues go to',
        state: usable.length ? 'warning' : 'todo',
        status: usable.length
          ? 'Every target is disabled'
          : firstActive
            ? 'No target yet'
            : 'Needs a connection first',
        cta:
          firstActive && !usable.length
            ? {
                label: 'Add a target',
                action: { kind: 'add_target', connectionId: firstActive.id },
              }
            : usable.length
              ? {
                  label: 'Review targets',
                  action: { kind: 'open_connection', connectionId: usable[0]!.connectionId },
                }
              : undefined,
      };

  const routed = enabled.filter((entry) => rulesForTarget(rules, entry.id).length > 0);
  const manualOnly = enabled.length - routed.length;

  const route: IntegrationStep = routed.length
    ? {
        id: 'route',
        title: 'Route incidents',
        caption: 'A rule under Alerting picks which incidents',
        state: 'done',
        status: manualOnly
          ? `${pluralize(routed.length, 'target')} routed · ${manualOnly} by hand only`
          : routed.length === 1
            ? 'Its target is routed'
            : `All ${routed.length} targets are routed`,
      }
    : {
        id: 'route',
        title: 'Route incidents',
        caption: 'A rule under Alerting picks which incidents',
        state: enabled.length ? 'warning' : 'todo',
        status: enabled.length ? 'Issues are only filed by hand' : 'Needs a target first',
        cta: enabled.length
          ? { label: 'Add a routing rule', action: { kind: 'routing_rules' } }
          : undefined,
      };

  return [connect, target, route];
};

/** The first step that needs doing and has something to click. */
export const nextIntegrationStep = (steps: IntegrationStep[]): IntegrationStep | null =>
  steps.find((step) => step.state !== 'done' && step.cta) ?? null;
