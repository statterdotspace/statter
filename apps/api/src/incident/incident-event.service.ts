import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IncidentEventOrm, IncidentEventType } from '@statter/database';
import { Repository } from 'typeorm';

export interface RecordIncidentEventParams {
  incidentId: string;
  type: IncidentEventType;
  actorId?: string | null;
  message?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Data access for the incident timeline — detection, notifications,
 * escalations, acknowledgements, comments and the resolution.
 */
@Injectable()
export class IncidentEventService {
  constructor(
    @InjectRepository(IncidentEventOrm)
    private readonly repo: Repository<IncidentEventOrm>
  ) {}

  record(params: RecordIncidentEventParams): Promise<IncidentEventOrm> {
    return this.repo.save({
      incidentId: params.incidentId,
      type: params.type,
      actorId: params.actorId ?? null,
      message: params.message ?? null,
      metadata: params.metadata ?? null,
    });
  }

  findByIncidentId(incidentId: string): Promise<IncidentEventOrm[]> {
    return this.repo.find({
      where: { incidentId },
      relations: ['actor'],
      order: { createdAt: 'ASC' },
    });
  }

  findByIdAndIncidentId(id: string, incidentId: string) {
    return this.repo.findOne({ where: { id, incidentId } });
  }

  delete(id: string) {
    return this.repo.delete(id);
  }
}
