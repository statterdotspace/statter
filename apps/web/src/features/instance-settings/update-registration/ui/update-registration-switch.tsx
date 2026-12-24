'use client';

import { Switch } from '@statter/ui/components/switch';
import { useUpdateRegistration } from '../model/use-update-registration';

interface UpdateRegistrationSwitchProps {
  registrationOpen: boolean;
}

const UpdateRegistrationSwitch = ({ registrationOpen }: UpdateRegistrationSwitchProps) => {
  const { setOpen, isSaving } = useUpdateRegistration();

  return (
    <label className="flex items-center justify-between gap-3">
      <span className="flex flex-col">
        <span className="text-sm font-medium">Open registration</span>
        <span className="text-xs text-muted-foreground">
          Anyone can create an account. When off, people join by invitation only.
        </span>
      </span>
      <Switch checked={registrationOpen} onCheckedChange={setOpen} disabled={isSaving} />
    </label>
  );
};

export { UpdateRegistrationSwitch };
