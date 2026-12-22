'use client';

import { createContext, useContext } from 'react';
import type { EnterpriseSlots, IssueTrackerTargetOption } from './types';

const NO_OPTIONS: IssueTrackerTargetOption[] = [];

const DEFAULT_SLOTS: EnterpriseSlots = {
  navLinks: [],
  useIssueTrackerTargetOptions: () => ({ options: NO_OPTIONS }),
};

const EnterpriseSlotsContext = createContext<EnterpriseSlots>(DEFAULT_SLOTS);

interface EnterpriseSlotsProviderProps {
  slots: EnterpriseSlots;
  children: React.ReactNode;
}

/** Mounted once per app shell; the server layout cannot pass hooks, so this is a client boundary. */
const EnterpriseSlotsProvider = ({ slots, children }: EnterpriseSlotsProviderProps) => (
  <EnterpriseSlotsContext.Provider value={slots}>{children}</EnterpriseSlotsContext.Provider>
);

const useEnterpriseSlots = (): EnterpriseSlots => useContext(EnterpriseSlotsContext);

export { EnterpriseSlotsProvider, useEnterpriseSlots };
