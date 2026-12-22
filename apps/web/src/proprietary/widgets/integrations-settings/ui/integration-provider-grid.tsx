// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Check, Lock, Plus } from 'lucide-react';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  INTEGRATION_REQUIRED_PLAN,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';
import { cn } from '@/shared/lib/utils';
import type { ProviderTile } from '../model/use-integrations-settings';
import { IntegrationProviderIcon } from '@/proprietary/features/integration';

interface IntegrationProviderGridProps {
  tiles: ProviderTile[];
  isLoading: boolean;
  onConnect: (provider: IntegrationProvider) => void;
}

const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';

const TileAction = ({ tile, onConnect }: { tile: ProviderTile; onConnect: () => void }) => {
  const { name } = integrationProviderMeta[tile.provider];

  switch (tile.state) {
    case 'coming_soon':
      return (
        <Badge variant="outline" className="text-muted-foreground">
          Coming soon
        </Badge>
      );
    case 'locked':
      return (
        <Badge variant="secondary" className="gap-1">
          <Lock className="size-3" />
          {INTEGRATION_REQUIRED_PLAN}
        </Badge>
      );
    case 'connected':
      return (
        <div className="flex items-center gap-1">
          <Badge
            variant="outline"
            className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          >
            <Check className="size-3" />
            Connected
          </Badge>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Connect another ${name} account`}
            onClick={onConnect}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      );
    case 'limit':
      return (
        <Button size="sm" variant="secondary" disabled title="Connection limit reached">
          Connect
        </Button>
      );
    default:
      return (
        <Button size="sm" variant="secondary" onClick={onConnect}>
          Connect
        </Button>
      );
  }
};

const IntegrationProviderGrid = ({ tiles, isLoading, onConnect }: IntegrationProviderGridProps) => {
  if (isLoading) {
    return (
      <div className={GRID}>
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[76px] rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <ul className={GRID}>
      {tiles.map((tile) => {
        const { name, description } = integrationProviderMeta[tile.provider];
        const isMuted = tile.state === 'coming_soon';

        return (
          <li key={tile.provider}>
            <div
              className={cn(
                'flex items-center gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-colors focus-within:border-foreground/30 hover:border-foreground/30',
                tile.state === 'connected' && 'border-primary/40',
                isMuted && 'opacity-60 hover:border-border'
              )}
            >
              <IntegrationProviderIcon provider={tile.provider} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{description}</p>
              </div>
              <div className="shrink-0">
                <TileAction tile={tile} onConnect={() => onConnect(tile.provider)} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export { IntegrationProviderGrid };
