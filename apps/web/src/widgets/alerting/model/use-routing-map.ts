'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { alertingRowId, useChannelsHref } from '@/features/alerting';
import type { AlertingSection } from './sections';

/**
 * The routing map on the overview: expand to full screen (Esc to leave), refit
 * when the frame changes size, and jump from a node to the row it stands for.
 */
export const useRoutingMap = (changeSection: (section: AlertingSection) => void) => {
  const router = useRouter();
  const channelsHref = useChannelsHref();
  const [expanded, setExpanded] = useState(false);
  const [fitSignal, setFitSignal] = useState(0);

  const toggleExpanded = useCallback(() => {
    setExpanded((value) => !value);
    setFitSignal((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') toggleExpanded();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded, toggleExpanded]);

  useEffect(() => {
    const onResize = () => setFitSignal((value) => value + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const focusRow = useCallback((elementId: string) => {
    window.setTimeout(() => {
      const row = document.getElementById(elementId);
      if (!row) return;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.setAttribute('data-focused', '');
      window.setTimeout(() => row.removeAttribute('data-focused'), 1800);
    }, 120);
  }, []);

  const onNodeSelect = useCallback(
    (nodeId: string) => {
      if (expanded) setExpanded(false);
      if (nodeId.startsWith('rule-')) {
        changeSection('rules');
        focusRow(alertingRowId('rule', nodeId.slice('rule-'.length)));
        return;
      }
      if (nodeId.startsWith('policy-')) {
        changeSection('policies');
        focusRow(alertingRowId('policy', nodeId.slice('policy-'.length)));
        return;
      }
      if (nodeId.startsWith('channel-')) router.push(channelsHref);
    },
    [expanded, changeSection, focusRow, router, channelsHref]
  );

  return { expanded, toggleExpanded, fitSignal, onNodeSelect };
};
