import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { StatusPageSubscriberChannel } from '@statter/database';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s.]+\.[^@\s]+$/;
const SLACK_WEBHOOK_PATTERN = /^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+$/;
const TELEGRAM_CHAT_PATTERN = /^-?\d{1,20}$/;

const PATTERN_BY_CHANNEL: Record<StatusPageSubscriberChannel, RegExp> = {
  [StatusPageSubscriberChannel.EMAIL]: EMAIL_PATTERN,
  [StatusPageSubscriberChannel.SLACK]: SLACK_WEBHOOK_PATTERN,
  [StatusPageSubscriberChannel.TELEGRAM]: TELEGRAM_CHAT_PATTERN,
};

const MESSAGE_BY_CHANNEL: Record<StatusPageSubscriberChannel, string> = {
  [StatusPageSubscriberChannel.EMAIL]: 'Enter a valid email address',
  [StatusPageSubscriberChannel.SLACK]: 'Enter a valid Slack incoming webhook URL',
  [StatusPageSubscriberChannel.TELEGRAM]: 'Enter a valid Telegram chat id',
};

/**
 * Validates that `target` matches the shape the sibling `channel` requires —
 * what counts as valid differs completely between an email address, a Slack
 * webhook URL and a Telegram chat id.
 */
@ValidatorConstraint({ name: 'IsSubscriberTarget', async: false })
class IsSubscriberTargetConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    const channel = (args.object as { channel?: StatusPageSubscriberChannel }).channel;
    if (!channel || !(channel in PATTERN_BY_CHANNEL)) return true;
    if (typeof value !== 'string') return false;

    return PATTERN_BY_CHANNEL[channel].test(value);
  }

  defaultMessage(args: ValidationArguments): string {
    const channel = (args.object as { channel?: StatusPageSubscriberChannel }).channel;
    return channel ? MESSAGE_BY_CHANNEL[channel] : 'Enter a valid subscription target';
  }
}

export function IsSubscriberTarget(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsSubscriberTargetConstraint,
    });
  };
}
