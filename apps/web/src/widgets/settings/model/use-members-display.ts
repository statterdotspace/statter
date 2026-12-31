'use client';

import { DEFAULT_MEMBERS_DISPLAY, useListDisplay } from '@/entities/workspace-preferences';

/** The member's saved members Display slice and its setters. */
export const useMembersDisplay = () => useListDisplay('membersDisplay', DEFAULT_MEMBERS_DISPLAY);
