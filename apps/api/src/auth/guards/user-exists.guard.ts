import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { UsersService } from '../../users/users.service';

@Injectable()
export class UserExistsGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const existingUser = await this.usersService.findByEmail(request.body.email);

    // An unverified account is a pending sign-up: registering again replaces it, so a squatter
    // who typed someone else's email cannot lock that person out.
    if (existingUser?.verifiedAt) {
      throw new ConflictException('User already exists');
    }

    return true;
  }
}
