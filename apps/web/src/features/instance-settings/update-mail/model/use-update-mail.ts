'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  buildMailPayload,
  canForceSave,
  firstIssue,
  getTestFailureCode,
  hasSensitiveMailChange,
  isPasswordConfirmationError,
  mailFormSchema,
  useSyncInstanceSettings,
  type MailFormState,
  type MailSettings,
  type MailTestStatus,
} from '@/entities/instance-settings';
import { getErrorMessage, instanceSettingsApi } from '@/shared/api';
import { usePasswordConfirmation } from '@/shared/lib/hooks/use-password-confirmation';
import { KEEP_SECRET } from '@/shared/lib/secret-field';

const toFormState = (mail: MailSettings): MailFormState => ({
  driver: mail.driver,
  fromEmail: mail.fromEmail,
  smtpHost: mail.smtp.host,
  smtpPort: String(mail.smtp.port),
  smtpSecure: mail.smtp.secure,
  smtpRequireTls: mail.smtp.requireTls,
  smtpUser: mail.smtp.user,
  smtpPassword: KEEP_SECRET,
  resendApiKey: KEEP_SECRET,
});

interface TestOutcome {
  status: MailTestStatus;
  code: string | null;
}

export const useUpdateMail = (mail: MailSettings) => {
  const sync = useSyncInstanceSettings();
  const confirmation = usePasswordConfirmation();
  const [form, setForm] = useState<MailFormState>(() => toFormState(mail));
  const [validationError, setValidationError] = useState<string | null>(null);
  /** A failed test (422): nothing was saved, the user may save anyway unless the host is blocked. */
  const [testFailure, setTestFailure] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<TestOutcome | null>(null);

  const payload = buildMailPayload(form, mail);
  const needsPassword = confirmation.requested || hasSensitiveMailChange(payload);

  const mutation = useMutation({
    mutationFn: (force: boolean) =>
      instanceSettingsApi.updateMail({
        ...buildMailPayload(form, mail),
        ...(needsPassword && confirmation.currentPassword
          ? { currentPassword: confirmation.currentPassword }
          : {}),
        ...(force ? { force: true } : {}),
      }),
    onSuccess: async ({ settings, test }) => {
      await sync(settings);
      setForm(toFormState(settings.mail));
      setTestFailure(null);
      setOutcome(test);
      confirmation.reset();
      if (test.status === 'failed') {
        toast.warning(`Saved despite a failed test email (${test.code ?? 'unknown error'})`);
      } else if (test.status === 'sent') {
        toast.success('Mail settings saved, test email sent');
      } else {
        toast.success('Mail settings saved');
      }
    },
    onError: (error) => {
      if (isPasswordConfirmationError(error)) {
        confirmation.request();
        toast.error('Enter your current password to confirm this change');
        return;
      }
      const code = getTestFailureCode(error);
      if (code) {
        setTestFailure(code);
        return;
      }
      toast.error(getErrorMessage(error));
    },
  });

  const submit = (force = false) => {
    const problem = firstIssue(
      mailFormSchema.safeParse({ fromEmail: form.fromEmail.trim(), smtpPort: Number(form.smtpPort) })
    );
    setValidationError(problem);
    if (problem) return;
    setTestFailure(null);
    mutation.mutate(force);
  };

  const patch = (changes: Partial<MailFormState>) => {
    setForm((current) => ({ ...current, ...changes }));
    setTestFailure(null);
  };

  return {
    form,
    patch,
    savedSecretState: mail.secretState,
    needsPassword,
    currentPassword: confirmation.currentPassword,
    setCurrentPassword: confirmation.setCurrentPassword,
    validationError,
    testFailure,
    canForce: testFailure !== null && canForceSave(testFailure),
    outcome,
    isSaving: mutation.isPending,
    submit: () => submit(false),
    saveAnyway: () => submit(true),
  };
};
