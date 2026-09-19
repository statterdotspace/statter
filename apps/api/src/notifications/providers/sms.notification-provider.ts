import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, SmsNotificationConfig } from '../types/notification.types';

/** An SMS is read on a phone that is face-down on a nightstand — keep it short. */
const MAX_BODY_LENGTH = 300;

/**
 * Twilio-backed SMS, so a rotation can page without a separate
 * incident-management product alongside the monitoring.
 *
 * Credentials come from the workspace's own destination config when present,
 * falling back to the platform account — that is what makes SMS available to
 * teams without a Twilio contract of their own.
 */
@Injectable()
export class SmsNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.SMS;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const destination = config as unknown as SmsNotificationConfig;
    if (!destination.to) throw new Error('SMS destination number is not configured');

    const accountSid =
      destination.accountSid ?? this.configService.get<string>('twilio.accountSid');
    const authToken = destination.authToken ?? this.configService.get<string>('twilio.authToken');
    const from = destination.from ?? this.configService.get<string>('twilio.from');

    if (!accountSid || !authToken || !from) {
      throw new Error('SMS delivery is not configured (missing Twilio credentials)');
    }

    const body = new URLSearchParams({
      To: destination.to,
      From: from,
      Body: this.buildText(payload),
    });

    await firstValueFrom(
      this.httpService.post(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        body.toString(),
        {
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          auth: { username: accountSid, password: authToken },
        }
      )
    );
  }

  private buildText(payload: NotificationPayload): string {
    const prefix = payload.variant === 'resolved' ? 'RESOLVED' : payload.severity.toUpperCase();
    const text = `[Statter ${prefix}] ${payload.monitorName}: ${payload.summary}`;

    return text.length > MAX_BODY_LENGTH ? `${text.slice(0, MAX_BODY_LENGTH - 1)}…` : text;
  }
}
