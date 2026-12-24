'use client';

import { Button } from '@statter/ui/components/button';
import { useSendTestMail } from '../model/use-send-test-mail';

interface SendTestMailButtonProps {
  /** Nothing to test until a delivery driver is saved. */
  disabled?: boolean;
}

const SendTestMailButton = ({ disabled }: SendTestMailButtonProps) => {
  const { send, isSending } = useSendTestMail();

  return (
    <Button type="button" variant="outline" onClick={send} disabled={disabled || isSending}>
      {isSending ? 'Sending...' : 'Send test email'}
    </Button>
  );
};

export { SendTestMailButton };
