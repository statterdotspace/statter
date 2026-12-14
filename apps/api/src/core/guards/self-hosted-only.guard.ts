import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { isCloud } from '@statter/utils';

@Injectable()
export class SelfHostedOnlyGuard implements CanActivate {
  canActivate(): boolean {
    if (isCloud()) throw new NotFoundException();
    return true;
  }
}
