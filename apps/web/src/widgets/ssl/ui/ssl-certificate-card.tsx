'use client';

import { ChevronRight, ShieldCheck } from 'lucide-react';
import {
  formatDaysRemaining,
  sslExpiryClass,
  sslGradeClass,
  type SslSnapshot,
} from '@/entities/ssl';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@statter/ui/components/card';

interface SslCertificateCardProps {
  snapshot: SslSnapshot | null;
  isLoading: boolean;
}

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString('uk-UA', { dateStyle: 'long' }) : '—';

/** "Yes · 1y" reads better than a raw second count next to a boolean. */
const formatHsts = (enabled: boolean, maxAgeSeconds: number | null) => {
  if (!enabled) return 'Not enabled';
  if (!maxAgeSeconds) return 'Enabled';
  const days = Math.round(maxAgeSeconds / 86400);
  return days >= 365 ? `Enabled · ${Math.round(days / 365)}y` : `Enabled · ${days}d`;
};

/**
 * The whole chain, every day: expiry is the obvious failure, but a weak cipher
 * suite is the one that shows up in an audit.
 */
const SslCertificateCard = ({ snapshot, isLoading }: SslCertificateCardProps) => {
  if (isLoading) {
    return <div className="h-56 animate-pulse rounded-2xl bg-neutral-100" />;
  }

  if (!snapshot) return null;

  const facts: [string, string][] = [
    ['Issuer', snapshot.issuer ?? '—'],
    ['Expires', formatDate(snapshot.expiresAt)],
    ['Protocol', snapshot.protocol ?? '—'],
    ['Cipher', snapshot.cipherName ?? '—'],
    ['Forward secrecy', snapshot.forwardSecrecy ? 'Yes' : 'No'],
    ['HSTS', formatHsts(snapshot.hsts, snapshot.hstsMaxAgeSeconds)],
    ['OCSP stapling', snapshot.ocspStapled ? 'Enabled' : 'Not enabled'],
    ['Hostname match', snapshot.hostnameMatch ? 'Yes' : 'No'],
  ];

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="size-5 text-teal-500" />
          <CardTitle className="text-base font-semibold text-neutral-900">
            TLS certificate
          </CardTitle>
          {snapshot.grade ? (
            <Badge variant="outline" className={cn('border', sslGradeClass[snapshot.grade])}>
              {snapshot.grade}
              {snapshot.gradeScore !== null ? ` · ${snapshot.gradeScore}` : ''}
            </Badge>
          ) : null}
          <Badge variant="outline" className={cn('border', sslExpiryClass(snapshot.daysRemaining))}>
            {formatDaysRemaining(snapshot.daysRemaining)}
          </Badge>
          {snapshot.selfSigned ? (
            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              Self-signed
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          {snapshot.host}:{snapshot.port} · checked{' '}
          {new Date(snapshot.checkedAt).toLocaleString('uk-UA', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
                {label}
              </dt>
              <dd className="mt-0.5 truncate text-sm font-medium text-neutral-900" title={value}>
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {snapshot.chain.length > 0 ? (
          <div className="border-t border-neutral-100 pt-3">
            <p className="mb-1.5 text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Chain
            </p>
            <div className="flex flex-wrap items-center gap-1 text-xs text-neutral-600">
              {snapshot.chain.map((link, index) => (
                <span key={link.fingerprint256 ?? index} className="inline-flex items-center gap-1">
                  {index > 0 ? <ChevronRight className="size-3 text-neutral-300" /> : null}
                  <span
                    className="rounded-md border border-neutral-200 px-1.5 py-0.5"
                    title={`Valid to ${formatDate(link.validTo)}${link.keyBits ? ` · ${link.keyBits}-bit` : ''}`}
                  >
                    {link.subject ?? 'Unknown'}
                    {link.isRoot ? ' (root)' : ''}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {snapshot.sans.length > 0 ? (
          <div className="border-t border-neutral-100 pt-3">
            <p className="mb-1.5 text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Covers {snapshot.sans.length} name(s)
            </p>
            <p className="text-xs text-neutral-600">{snapshot.sans.join(', ')}</p>
          </div>
        ) : null}

        {snapshot.gradeNotes.length > 0 ? (
          <div className="border-t border-neutral-100 pt-3">
            <p className="mb-1.5 text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Grading notes
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-xs text-neutral-600">
              {snapshot.gradeNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

export { SslCertificateCard };
