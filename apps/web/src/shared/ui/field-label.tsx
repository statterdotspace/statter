'use client';

import * as React from 'react';
import { CircleHelp } from 'lucide-react';

import { cn } from '@/shared/lib/utils';
import { Label } from '@/shared/ui/label';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/shared/ui/hover-card';

interface FieldLabelProps extends React.ComponentProps<'label'> {
  hint?: React.ReactNode;
}

function FieldLabel({ className, children, hint, ...props }: FieldLabelProps) {
  return (
    <div className="flex items-center gap-1.5">
      <Label className={className} {...props}>
        {children}
      </Label>
      {hint ? (
        <HoverCard>
          <HoverCardTrigger
            render={
              <button
                type="button"
                aria-label="More info"
                className={cn(
                  'inline-flex text-muted-foreground/70 transition-colors outline-none hover:text-foreground focus-visible:text-foreground'
                )}
              />
            }
          >
            <CircleHelp className="size-3.5" />
          </HoverCardTrigger>
          <HoverCardContent
            side="top"
            className="z-[6000] w-64 text-xs leading-relaxed text-muted-foreground"
          >
            {hint}
          </HoverCardContent>
        </HoverCard>
      ) : null}
    </div>
  );
}

export { FieldLabel };
