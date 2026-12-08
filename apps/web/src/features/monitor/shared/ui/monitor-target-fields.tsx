'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Field, FieldError } from '@statter/ui/components';
import { Combobox } from '@statter/ui/components/combobox-select';
import { dnsRecordTypeOptions, isDatabaseMonitor } from '@/entities/monitor';
import type { DnsRecordType, MonitorConfig } from '@/entities';
import type { MonitorFormValues } from '../model/types';
import { useDatabasePasswordField } from '../model/use-database-password-field';
import { useMonitorFieldHelpers } from '../model/use-monitor-field-helpers';

interface MonitorTargetFieldsProps {
  form: UseFormReturn<MonitorFormValues>;
  idPrefix: string;
}

const MonitorTargetFields = ({ form, idPrefix }: MonitorTargetFieldsProps) => {
  const { config, getError, setField, setConfigField, numberOrUndefined } =
    useMonitorFieldHelpers(form);
  const password = useDatabasePasswordField(form);
  const type = form.watch('type');

  const scheduleMode: 'period' | 'cron' =
    typeof config.cronExpression === 'string' && config.cronExpression.length > 0
      ? 'cron'
      : 'period';

  const setScheduleMode = (mode: 'period' | 'cron') => {
    const next: Record<string, unknown> = {
      gracePeriodSeconds: (config.gracePeriodSeconds as number) ?? 60,
      pingToken: config.pingToken,
    };

    if (mode === 'cron') {
      next.cronExpression = (config.cronExpression as string) ?? '0 * * * *';
    } else {
      next.expectedPeriodSeconds = (config.expectedPeriodSeconds as number) ?? 3600;
    }
    setField('config', next as MonitorConfig);
  };

  if (type === 'http' || type === 'https') {
    return (
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-url`}
          hint="The full URL we request, including the scheme (https://)."
        >
          URL
        </FieldLabel>
        <Input
          id={`${idPrefix}-url`}
          placeholder="https://example.com"
          aria-invalid={Boolean(getError('url'))}
          {...form.register('url')}
        />
        <FieldError>{getError('url')}</FieldError>
      </Field>
    );
  }

  if (type === 'tcp') {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-host`}
            hint="The hostname or IP address to reach, without a scheme (e.g. example.com)."
          >
            Host
          </FieldLabel>
          <Input
            id={`${idPrefix}-host`}
            placeholder="example.com"
            aria-invalid={Boolean(getError('config.host'))}
            value={(config.host as string) ?? ''}
            onChange={(event) => setConfigField('host', event.target.value)}
          />
          <FieldError>{getError('config.host')}</FieldError>
        </Field>

        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-port`}
            hint="The TCP port to connect to (e.g. 443 for HTTPS, 5432 for Postgres)."
          >
            Port
          </FieldLabel>
          <Input
            id={`${idPrefix}-port`}
            type="number"
            placeholder="443"
            aria-invalid={Boolean(getError('config.port'))}
            value={(config.port as number) ?? ''}
            onChange={(event) => setConfigField('port', numberOrUndefined(event.target))}
          />
          <FieldError>{getError('config.port')}</FieldError>
        </Field>
      </div>
    );
  }

  if (isDatabaseMonitor(type)) {
    return (
      <>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-host`}
              hint="The database server's hostname or IP address. It has to be reachable from our check regions."
            >
              Host
            </FieldLabel>
            <Input
              id={`${idPrefix}-host`}
              placeholder="db.example.com"
              aria-invalid={Boolean(getError('config.host'))}
              value={(config.host as string) ?? ''}
              onChange={(event) => setConfigField('host', event.target.value)}
            />
            <FieldError>{getError('config.host')}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor={`${idPrefix}-port`} hint="The port the database listens on.">
              Port
            </FieldLabel>
            <Input
              id={`${idPrefix}-port`}
              type="number"
              aria-invalid={Boolean(getError('config.port'))}
              value={(config.port as number) ?? ''}
              onChange={(event) => setConfigField('port', numberOrUndefined(event.target))}
            />
            <FieldError>{getError('config.port')}</FieldError>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-username`}
              hint="Leave empty if the server does not require authentication."
            >
              Username
            </FieldLabel>
            <Input
              id={`${idPrefix}-username`}
              autoComplete="off"
              placeholder="Optional"
              value={(config.username as string) ?? ''}
              onChange={(event) => setConfigField('username', event.target.value)}
            />
          </Field>

          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel
                htmlFor={`${idPrefix}-password`}
                hint="Stored encrypted and never shown again. Leave empty to keep the current one; changing the host or port requires entering it again."
              >
                Password
              </FieldLabel>
              {password.canRemove ? (
                <button
                  type="button"
                  onClick={password.remove}
                  className="text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground"
                >
                  Remove
                </button>
              ) : null}
              {password.isRemoving ? (
                <button
                  type="button"
                  onClick={password.undoRemove}
                  className="text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground"
                >
                  Keep
                </button>
              ) : null}
            </div>
            <Input
              id={`${idPrefix}-password`}
              type="password"
              autoComplete="new-password"
              placeholder={password.placeholder}
              value={password.value}
              onChange={(event) => password.change(event.target.value)}
            />
          </Field>
        </div>

        {type !== 'redis' ? (
          <Field>
            <FieldLabel
              htmlFor={`${idPrefix}-database`}
              hint={
                type === 'postgres'
                  ? 'The database to connect to.'
                  : 'Optional. The database to select after connecting.'
              }
            >
              Database
            </FieldLabel>
            <Input
              id={`${idPrefix}-database`}
              placeholder={type === 'postgres' ? 'postgres' : 'Optional'}
              aria-invalid={Boolean(getError('config.database'))}
              value={(config.database as string) ?? ''}
              onChange={(event) => setConfigField('database', event.target.value)}
            />
            <FieldError>{getError('config.database')}</FieldError>
          </Field>
        ) : null}

        <p className="-mt-1 text-xs text-muted-foreground">
          Use a dedicated read-only user: the check only connects and runs a trivial read.
        </p>
      </>
    );
  }

  if (type === 'ssl' || type === 'ping') {
    return (
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-host`}
          hint={
            type === 'ssl'
              ? 'The hostname whose TLS certificate we inspect (e.g. example.com).'
              : 'The hostname or IP address to reach, without a scheme (e.g. example.com).'
          }
        >
          Host
        </FieldLabel>
        <Input
          id={`${idPrefix}-host`}
          placeholder="example.com"
          aria-invalid={Boolean(getError('config.host'))}
          value={(config.host as string) ?? ''}
          onChange={(event) => setConfigField('host', event.target.value)}
        />
        <FieldError>{getError('config.host')}</FieldError>
      </Field>
    );
  }

  if (type === 'dns') {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-hostname`}
            hint="The domain name to resolve DNS records for (e.g. example.com)."
          >
            Hostname
          </FieldLabel>
          <Input
            id={`${idPrefix}-hostname`}
            placeholder="example.com"
            aria-invalid={Boolean(getError('config.hostname'))}
            value={(config.hostname as string) ?? ''}
            onChange={(event) => setConfigField('hostname', event.target.value)}
          />
          <FieldError>{getError('config.hostname')}</FieldError>
        </Field>

        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-record-type`}
            hint="Which DNS record to resolve and validate (A, AAAA, CNAME, MX, TXT, NS)."
          >
            Record
          </FieldLabel>
          <Combobox
            id={`${idPrefix}-record-type`}
            hideSearch
            placeholder="Type"
            options={dnsRecordTypeOptions.map((record) => ({ value: record, label: record }))}
            value={(config.recordType as string) ?? ''}
            onValueChange={(value) => setConfigField('recordType', value as DnsRecordType)}
          />
          <FieldError>{getError('config.recordType')}</FieldError>
        </Field>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <Field>
        <FieldLabel
          htmlFor={`${idPrefix}-heartbeat-mode`}
          hint="How the expected schedule is described: a fixed period, or a cron expression for irregular jobs."
        >
          Schedule
        </FieldLabel>
        <Combobox
          id={`${idPrefix}-heartbeat-mode`}
          hideSearch
          options={[
            { value: 'period', label: 'Every N seconds' },
            { value: 'cron', label: 'Cron expression' },
          ]}
          value={scheduleMode}
          onValueChange={(value) => setScheduleMode(value as 'period' | 'cron')}
        />
      </Field>

      {scheduleMode === 'period' ? (
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-period`}
            hint="How often a ping is expected, in seconds. A ping that doesn't arrive within this period (plus grace) opens an incident."
          >
            Expected period (s)
          </FieldLabel>
          <Input
            id={`${idPrefix}-period`}
            type="number"
            min={10}
            max={2592000}
            placeholder="3600"
            aria-invalid={Boolean(getError('config.expectedPeriodSeconds'))}
            value={(config.expectedPeriodSeconds as number) ?? ''}
            onChange={(event) =>
              setConfigField('expectedPeriodSeconds', numberOrUndefined(event.target))
            }
          />
          <FieldError>{getError('config.expectedPeriodSeconds')}</FieldError>
        </Field>
      ) : (
        <Field>
          <FieldLabel
            htmlFor={`${idPrefix}-cron`}
            hint="A 5-field cron expression describing when pings are expected (e.g. 0 2 * * * for daily at 02:00)."
          >
            Cron expression
          </FieldLabel>
          <Input
            id={`${idPrefix}-cron`}
            placeholder="0 2 * * *"
            aria-invalid={Boolean(getError('config.expectedPeriodSeconds'))}
            value={(config.cronExpression as string) ?? ''}
            onChange={(event) => setConfigField('cronExpression', event.target.value)}
          />
          <FieldError>{getError('config.expectedPeriodSeconds')}</FieldError>
        </Field>
      )}
    </div>
  );
};

export { MonitorTargetFields };
