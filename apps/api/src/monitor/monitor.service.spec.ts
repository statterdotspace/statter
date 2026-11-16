import { BadRequestException } from '@nestjs/common';
import { MonitorOrm } from '@statter/database';
import { MonitorService } from './monitor.service';
import { IncidentService } from '../incident/incident.service';

describe('Monitor dependency handling', () => {
  it('detects an active incident on the parent chain', async () => {
    const incidentRepo = {} as any;
    const monitorRepo = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ id: 'child', parentId: 'gateway', activeIncidentId: null })
        .mockResolvedValueOnce({ id: 'gateway', parentId: null, activeIncidentId: 'incident-1' }),
    } as any;

    const incidentService = new IncidentService(incidentRepo, monitorRepo);

    await expect(incidentService.hasActiveIncidentInParentChain('child')).resolves.toBe(true);
  });

  it('rejects self-parent and cyclic dependencies', async () => {
    const monitorRepo = { findOne: jest.fn() } as any;
    const checkRepo = {} as any;
    const service = new MonitorService(monitorRepo, checkRepo);

    await expect(
      service.validateParentRelationship('workspace-1', 'child', 'child')
    ).rejects.toThrow(BadRequestException);

    monitorRepo.findOne.mockResolvedValueOnce({
      id: 'gateway',
      parentId: 'child',
      workspaceId: 'workspace-1',
    });
    await expect(
      service.validateParentRelationship('workspace-1', 'child', 'gateway')
    ).rejects.toThrow(BadRequestException);
  });
});
