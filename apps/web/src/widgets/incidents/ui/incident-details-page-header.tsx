import Link from 'next/link';
import { ArrowLeft, MoreHorizontal, Share2 } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';

interface IncidentDetailsPageHeaderProps {
  workspaceSlug: string;
}

const IncidentDetailsPageHeader = ({ workspaceSlug }: IncidentDetailsPageHeaderProps) => {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        render={<Link href={`/${workspaceSlug}/incidents`} />}
      >
        <ArrowLeft className="size-4" />
        Back to incidents
      </Button>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5">
          <Share2 className="size-4" />
          Share
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="icon-sm" aria-label="More actions">
                <MoreHorizontal className="size-4" />
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Copy link</DropdownMenuItem>
            <DropdownMenuItem>Export timeline</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

export { IncidentDetailsPageHeader };
