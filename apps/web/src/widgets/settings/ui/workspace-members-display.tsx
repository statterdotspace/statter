'use client';

import { LayoutGrid, Rows3 } from 'lucide-react';
import { MEMBERS_DISPLAY_PROPERTIES, type ListViewMode } from '@/entities/workspace-preferences';
import { SearchFilters } from '@/shared/ui/search-filters';

interface WorkspaceMembersDisplayProps {
  viewMode: ListViewMode;
  onViewModeChange: (value: ListViewMode) => void;
  displayProperties: string[];
  onDisplayPropertiesChange: (value: string[]) => void;
  className?: string;
}

/** The members toolbar: only the Display panel (cards/rows and visible columns). */
const WorkspaceMembersDisplay = ({
  viewMode,
  onViewModeChange,
  displayProperties,
  onDisplayPropertiesChange,
  className,
}: WorkspaceMembersDisplayProps) => (
  <SearchFilters
    className={className}
    view={{
      value: viewMode,
      onChange: (value) => onViewModeChange(value as ListViewMode),
      options: [
        { value: 'cards', label: 'Cards', icon: <LayoutGrid /> },
        { value: 'rows', label: 'Rows', icon: <Rows3 /> },
      ],
    }}
    displayProperties={{
      options: MEMBERS_DISPLAY_PROPERTIES,
      value: displayProperties,
      onChange: onDisplayPropertiesChange,
    }}
  />
);

export { WorkspaceMembersDisplay };
