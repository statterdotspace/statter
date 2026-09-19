'use client';

import type { ComponentProps } from 'react';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@statter/ui/components/input-group';

const WorkspaceSlugInput = (props: ComponentProps<typeof InputGroupInput>) => (
  <InputGroup className="overflow-hidden shadow-xs has-[>[data-align=inline-start]]:[&>input]:pl-3">
    <InputGroupAddon className="h-full shrink-0 border-r border-input bg-muted/40 px-3">
      app.statter.space/
    </InputGroupAddon>
    <InputGroupInput aria-label="Workspace slug" {...props} />
  </InputGroup>
);

export { WorkspaceSlugInput };
