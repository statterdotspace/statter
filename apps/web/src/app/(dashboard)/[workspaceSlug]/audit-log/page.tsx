import { AuditLogPageClient } from './page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Audit log',
};

export default function AuditLogPage() {
  return <AuditLogPageClient />;
}
