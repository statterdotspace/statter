'use client';

import { ChevronRight } from 'lucide-react';
import { sslGradeClass, type SslSnapshot } from '@/entities/ssl';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';
import { StatusDot } from '@/shared/ui/list-meta';
import { Skeleton } from '@statter/ui/components/skeleton';
import { sslExpiryMeta, sslGradeChipClass } from '../lib/ssl-view';

interface SslCertificateCardProps {
  snapshot: SslSnapshot | null;
  isLoading: boolean;
}

/** "Yes · 1y" reads better than a raw second count next to a boolean. */
const formatHsts = (enabled: boolean, maxAgeSeconds: number | null) => {
  if (!enabled) return 'Not enabled';
  if (!maxAgeSeconds) return 'Enabled';
  const days = Math.round(maxAgeSeconds / 86400);
  return days >= 365 ? `Enabled · ${Math.round(days / 365)}y` : `Enabled · ${days}d`;
};

/** A labelled block under the facts grid: chain, names, grading notes. */
const CertificateDetail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-1 border-t border-border px-3 py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
    <p className="text-xs text-muted-foreground">{label}</p>
    <div className="min-w-0 text-xs text-foreground/80">{children}</div>
  </div>
);

/**
 * The whole chain, every day: expiry is the obvious failure, but a weak cipher
 * suite is the one that shows up in an audit.
 */
const SslCertificateCard = ({ snapshot, isLoading }: SslCertificateCardProps) => {
  const formatter = useDateFormatter();

  if (isLoading) {
    return (
      <DetailsSection title="TLS certificate">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="space-y-1.5 bg-background px-3 py-2.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </DetailsSection>
    );
  }

  if (!snapshot) return null;

  const facts: [string, string][] = [
    ['Issuer', snapshot.issuer ?? '—'],
    ['Expires', formatter.longDate(snapshot.expiresAt)],
    ['Protocol', snapshot.protocol ?? '—'],
    ['Cipher', snapshot.cipherName ?? '—'],
    ['Forward secrecy', snapshot.forwardSecrecy ? 'Yes' : 'No'],
    ['HSTS', formatHsts(snapshot.hsts, snapshot.hstsMaxAgeSeconds)],
    ['OCSP stapling', snapshot.ocspStapled ? 'Enabled' : 'Not enabled'],
    ['Hostname match', snapshot.hostnameMatch ? 'Yes' : 'No'],
  ];

  const hasDetails =
    snapshot.chain.length > 0 || snapshot.sans.length > 0 || snapshot.gradeNotes.length > 0;

  return (
    <DetailsSection
      title={
        <>
          TLS certificate
          {snapshot.grade ? (
            <span className={cn(sslGradeChipClass, sslGradeClass[snapshot.grade])}>
              {snapshot.grade}
              {snapshot.gradeScore !== null ? ` · ${snapshot.gradeScore}` : ''}
            </span>
          ) : null}
          <StatusDot meta={sslExpiryMeta(snapshot.daysRemaining)} />
          {snapshot.selfSigned ? (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Self-signed
            </span>
          ) : null}
        </>
      }
      description={`${snapshot.host}:${snapshot.port} · checked ${formatter.dateTime(snapshot.checkedAt)}`}
    >
      <div className="overflow-hidden rounded-lg border border-border">
        <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 space-y-0.5 bg-background px-3 py-2.5">
              <dt className="truncate text-xs text-muted-foreground">{label}</dt>
              <dd className="truncate text-sm text-foreground" title={value}>
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {hasDetails ? (
          <div>
            {snapshot.chain.length > 0 ? (
              <CertificateDetail label="Chain">
                <div className="flex flex-wrap items-center gap-1">
                  {snapshot.chain.map((link, index) => (
                    <span
                      key={link.fingerprint256 ?? index}
                      className="inline-flex items-center gap-1"
                    >
                      {index > 0 ? (
                        <ChevronRight className="size-3 text-muted-foreground/60" />
                      ) : null}
                      <span
                        className="inline-flex h-5 items-center rounded-md border border-border bg-muted/60 px-1.5 text-[11px] leading-none text-muted-foreground"
                        title={`Valid to ${formatter.longDate(link.validTo)}${link.keyBits ? ` · ${link.keyBits}-bit` : ''}`}
                      >
                        {link.subject ?? 'Unknown'}
                        {link.isRoot ? ' (root)' : ''}
                      </span>
                    </span>
                  ))}
                </div>
              </CertificateDetail>
            ) : null}

            {snapshot.sans.length > 0 ? (
              <CertificateDetail label={`Covers ${snapshot.sans.length} name(s)`}>
                <p className="break-words">{snapshot.sans.join(', ')}</p>
              </CertificateDetail>
            ) : null}

            {snapshot.gradeNotes.length > 0 ? (
              <CertificateDetail label="Grading notes">
                <ul className="list-inside list-disc space-y-0.5">
                  {snapshot.gradeNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </CertificateDetail>
            ) : null}
          </div>
        ) : null}
      </div>
    </DetailsSection>
  );
};

export { SslCertificateCard };
