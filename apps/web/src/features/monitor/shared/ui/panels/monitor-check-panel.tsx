'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field, FieldError, Switch } from '@statter/ui/components';
import { Combobox } from '@statter/ui/components/combobox-select';
import { DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT, DEFAULT_PING_PACKETS } from '@statter/utils';
import { isDatabaseMonitor, keywordModeOptions } from '@/entities/monitor';
import type { KeywordMode, MonitorConfig } from '@/entities';
import type { MonitorFormValues } from '../../model/types';
import { useMonitorFieldHelpers } from '../../model/use-monitor-field-helpers';

interface MonitorCheckPanelProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
}

const MonitorCheckPanel = ({ form, idPrefix }: MonitorCheckPanelProps) => {
  const { config, getError, setField, setConfigField, numberOrUndefined } =
    useMonitorFieldHelpers(form);
  const type = form.watch('type');
  const keyword = (config.keyword as string) ?? '';

  if (type === 'http' || type === 'https') {
    return (
      <>
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-expected-status`}
            hint="The HTTP status code we treat as healthy. Anything else marks the check as down."
          >
            Expected status
          </FieldLabel>
          <Input
            id={`${idPrefix}-expected-status`}
            type="number"
            placeholder="200"
            aria-invalid={Boolean(getError('expectedStatus'))}
            {...form.register('expectedStatus', { valueAsNumber: true })}
          />
          <FieldError>{getError('expectedStatus')}</FieldError>
        </Field>

        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-keyword`}
            hint="Optionally require a piece of text to be present (or absent) in the response body."
          >
            Keyword
          </FieldLabel>
          <Input
            id={`${idPrefix}-keyword`}
            placeholder="Text expected in the response"
            value={keyword}
            onChange={(event) => setConfigField('keyword', event.target.value)}
          />
        </Field>

        {keyword.length > 0 ? (
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-keyword-mode`}
              hint="Whether the keyword must be present (contains) or absent (not contains) in the response."
            >
              Keyword mode
            </FieldLabel>
            <Combobox
              id={`${idPrefix}-keyword-mode`}
              hideSearch
              options={keywordModeOptions.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
              value={(config.keywordMode as string) ?? 'contains'}
              onValueChange={(value) => setConfigField('keywordMode', value as KeywordMode)}
            />
          </Field>
        ) : null}
      </>
    );
  }

  if (type === 'dns') {
    return (
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-expected-value`}
          hint="Optionally require the record to resolve to this exact value."
        >
          Expected value
        </FieldLabel>
        <Input
          id={`${idPrefix}-expected-value`}
          placeholder="1.2.3.4"
          value={(config.expectedValue as string) ?? ''}
          onChange={(event) => setConfigField('expectedValue', event.target.value)}
        />
      </Field>
    );
  }

  if (type === 'ssl') {
    return (
      <>
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-ssl-port`}
            hint="The TLS port to connect to. Usually 443 for HTTPS."
          >
            Port
          </FieldLabel>
          <Input
            id={`${idPrefix}-ssl-port`}
            type="number"
            placeholder="443"
            value={(config.port as number) ?? 443}
            onChange={(event) => setConfigField('port', numberOrUndefined(event.target))}
          />
        </Field>

        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-warn-days`}
            hint="Start warning this many days before the certificate expires."
          >
            Warn days before expiry
          </FieldLabel>
          <Input
            id={`${idPrefix}-warn-days`}
            type="number"
            placeholder="30"
            value={(config.warnDays as number) ?? 30}
            onChange={(event) => setConfigField('warnDays', numberOrUndefined(event.target))}
          />
        </Field>
      </>
    );
  }

  if (type === 'ping') {
    return (
      <>
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-packets`}
            hint="How many ICMP echo requests each check sends (1-10). More packets make packet loss visible, at the cost of a slightly longer check."
          >
            Packets
          </FieldLabel>
          <Input
            id={`${idPrefix}-packets`}
            type="number"
            min={1}
            max={10}
            placeholder={String(DEFAULT_PING_PACKETS)}
            aria-invalid={Boolean(getError('config.packets'))}
            value={(config.packets as number) ?? DEFAULT_PING_PACKETS}
            onChange={(event) => setConfigField('packets', numberOrUndefined(event.target))}
          />
          <FieldError>{getError('config.packets')}</FieldError>
        </Field>

        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-packet-loss`}
            hint="Packet loss above this percentage marks the check degraded; at or below it the check stays up. Losing every packet is always down. The default tolerates one lost packet out of four, because ICMP is best-effort."
          >
            Packet loss tolerance (%)
          </FieldLabel>
          <Input
            id={`${idPrefix}-packet-loss`}
            type="number"
            min={0}
            max={99}
            placeholder={String(DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT)}
            aria-invalid={Boolean(getError('config.packetLossThresholdPct'))}
            value={
              (config.packetLossThresholdPct as number) ?? DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT
            }
            onChange={(event) =>
              setConfigField('packetLossThresholdPct', numberOrUndefined(event.target))
            }
          />
          <FieldError>{getError('config.packetLossThresholdPct')}</FieldError>
        </Field>
      </>
    );
  }

  if (isDatabaseMonitor(type)) {
    const tls = config.tls === true;

    return (
      <>
        {type === 'mongodb' ? (
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-auth-source`}
              hint="The database the user is defined in. Usually admin."
            >
              Auth source
            </FieldLabel>
            <Input
              id={`${idPrefix}-auth-source`}
              placeholder="admin"
              value={(config.authSource as string) ?? ''}
              onChange={(event) => setConfigField('authSource', event.target.value)}
            />
          </Field>
        ) : null}

        {type === 'redis' ? (
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-redis-db`}
              hint="The logical database index (0-15) selected after connecting."
            >
              Database index
            </FieldLabel>
            <Input
              id={`${idPrefix}-redis-db`}
              type="number"
              min={0}
              max={15}
              placeholder="0"
              aria-invalid={Boolean(getError('config.db'))}
              value={(config.db as number) ?? ''}
              onChange={(event) => setConfigField('db', numberOrUndefined(event.target))}
            />
            <FieldError>{getError('config.db')}</FieldError>
          </Field>
        ) : null}

        <div className="flex items-center justify-between gap-4 rounded-lg border border-input px-3 py-2.5">
          <FieldLabel
            htmlFor={`${idPrefix}-tls`}
            hint="Connect over TLS. Required by most managed cloud databases."
          >
            Use TLS
          </FieldLabel>
          <Switch
            id={`${idPrefix}-tls`}
            checked={tls}
            onCheckedChange={(checked) =>
              setField('config', {
                ...config,
                tls: checked,
                tlsSkipVerify: checked ? config.tlsSkipVerify : false,
              } as MonitorConfig)
            }
          />
        </div>

        {tls ? (
          <div className="flex items-center justify-between gap-4 rounded-lg border border-input px-3 py-2.5">
            <FieldLabel
              htmlFor={`${idPrefix}-tls-skip-verify`}
              hint="Accept self-signed or private-CA certificates (e.g. AWS RDS). The connection is still encrypted, but the server's identity is not verified."
            >
              Skip certificate verification
            </FieldLabel>
            <Switch
              id={`${idPrefix}-tls-skip-verify`}
              checked={config.tlsSkipVerify === true}
              onCheckedChange={(checked) => setConfigField('tlsSkipVerify', checked)}
            />
          </div>
        ) : null}
      </>
    );
  }

  if (type === 'heartbeat') {
    return (
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-grace`}
          hint="Slack after the deadline before an incident opens — absorbs a job that runs a little late."
        >
          Grace period (s)
        </FieldLabel>
        <Input
          id={`${idPrefix}-grace`}
          type="number"
          min={0}
          max={604800}
          placeholder="60"
          value={(config.gracePeriodSeconds as number) ?? 60}
          onChange={(event) =>
            setConfigField('gracePeriodSeconds', numberOrUndefined(event.target))
          }
        />
      </Field>
    );
  }

  return null;
};

export { MonitorCheckPanel };
