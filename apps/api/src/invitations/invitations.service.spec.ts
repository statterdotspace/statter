import { InvitationOrm, InvitationStatus } from '@statter/database';
import { Repository } from 'typeorm';
import { InvitationsService } from './invitations.service';

describe('InvitationsService.existsPendingByEmail', () => {
  it('matches the email case-insensitively among unexpired pending invitations', async () => {
    const builder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getExists: jest.fn().mockResolvedValue(true),
    };
    const repo = { createQueryBuilder: jest.fn().mockReturnValue(builder) };
    const service = new InvitationsService(repo as unknown as Repository<InvitationOrm>);
    const now = new Date();

    expect(await service.existsPendingByEmail('Invitee@Example.com', now)).toBe(true);

    expect(builder.where).toHaveBeenCalledWith('LOWER(invitation.email) = LOWER(:email)', {
      email: 'Invitee@Example.com',
    });
    expect(builder.andWhere).toHaveBeenCalledWith('invitation.status = :status', {
      status: InvitationStatus.PENDING,
    });
    expect(builder.andWhere).toHaveBeenCalledWith('invitation.expiresAt > :now', { now });
  });
});
