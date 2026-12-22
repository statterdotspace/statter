'use client';

import { EnterpriseSlotsProvider } from '@/shared/lib/enterprise-slots';
import { enterpriseSlots } from '@/proprietary/slots';

/** Client boundary that hands the enterprise slots to the (server) dashboard layout. */
export const AppEnterpriseSlotsProvider = ({ children }: { children: React.ReactNode }) => (
  <EnterpriseSlotsProvider slots={enterpriseSlots}>{children}</EnterpriseSlotsProvider>
);
