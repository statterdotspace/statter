// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { AuditLogAction } from '../../core/audit/audit-log-actions.constant';
import { AuditLogService } from './audit-log.service';

const buildRow = (id: string, createdAt: Date) => ({ id, createdAt, workspaceId: 'ws-1' });

const buildService = (rows: unknown[], total: number) => {
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([rows, total]),
  };
  const repo = { createQueryBuilder: jest.fn().mockReturnValue(qb) } as any;

  return { qb, service: new AuditLogService(repo) };
};

describe('AuditLogService', () => {
  it('returns the page rows together with the total across all pages', async () => {
    const rows = [
      buildRow('3', new Date('2026-01-03T00:00:00Z')),
      buildRow('2', new Date('2026-01-02T00:00:00Z')),
    ];
    const { service } = buildService(rows, 5);

    const result = await service.findManyByWorkspaceId('ws-1', {}, 1, 2);

    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(5);
  });

  it('offsets by the previous pages and limits to perPage', async () => {
    const { qb, service } = buildService([], 0);

    await service.findManyByWorkspaceId('ws-1', {}, 3, 10);

    expect(qb.skip).toHaveBeenCalledWith(20);
    expect(qb.take).toHaveBeenCalledWith(10);
  });

  it('sorts newest first by default and honours an explicit sort', async () => {
    const defaults = buildService([], 0);
    await defaults.service.findManyByWorkspaceId('ws-1', {}, 1, 10);
    expect(defaults.qb.orderBy).toHaveBeenCalledWith('log.createdAt', 'DESC', 'NULLS LAST');

    const custom = buildService([], 0);
    await custom.service.findManyByWorkspaceId('ws-1', {}, 1, 10, {
      sortBy: 'userEmail',
      sortOrder: 'ASC',
    });
    expect(custom.qb.orderBy).toHaveBeenCalledWith('log.userEmail', 'ASC', 'NULLS LAST');
    expect(custom.qb.addOrderBy).toHaveBeenCalledWith('log.createdAt', 'DESC');
    expect(custom.qb.addOrderBy).toHaveBeenCalledWith('log.id', 'DESC');
  });

  it('does not override the direction when sorting by createdAt', async () => {
    const { qb, service } = buildService([], 0);

    await service.findManyByWorkspaceId('ws-1', {}, 1, 10, {
      sortBy: 'createdAt',
      sortOrder: 'ASC',
    });

    expect(qb.orderBy).toHaveBeenCalledWith('log.createdAt', 'ASC', 'NULLS LAST');
    expect(qb.addOrderBy).not.toHaveBeenCalledWith('log.createdAt', expect.anything());
    expect(qb.addOrderBy).toHaveBeenCalledWith('log.id', 'DESC');
  });

  it('scopes the query to the workspace', async () => {
    const { qb, service } = buildService([], 0);

    await service.findManyByWorkspaceId('ws-1', { action: AuditLogAction.MONITOR_CREATED }, 1, 10);

    expect(qb.where).toHaveBeenCalledWith('log.workspaceId = :workspaceId', {
      workspaceId: 'ws-1',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('log.action = :action', {
      action: AuditLogAction.MONITOR_CREATED,
    });
  });
});
