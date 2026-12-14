import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { isSelfHosted } from '@statter/utils';

@Injectable()
export class CloudOnlyGuard implements CanActivate {
  canActivate(): boolean {
    if (isSelfHosted()) throw new NotFoundException();
    return true;
  }
}
