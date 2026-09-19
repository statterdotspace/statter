import { Injectable } from '@nestjs/common';
import { EscalationPolicyOrm, IncidentSeverity } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

export interface EscalationPlan {
  policyId: string | null;
  /** When tier 1 is due. Null = nothing to escalate to. */
  firstTierAt: Date | null;
}

/**
 * Decides whether an incident enters an escalation ladder, and when its first
 * tier is due.
 *
 * SEV-3 deliberately never escalates: a stale docs build should file itself
 * into a channel for Monday, not walk up a chain of phones.
 */
@Injectable()
export class EscalationPlannerService {
  constructor(
    @InjectRepository(EscalationPolicyOrm)
    private readonly policyRepo: Repository<EscalationPolicyOrm>
  ) {}

  async planFor(workspaceId: string, severity: IncidentSeverity): Promise<EscalationPlan> {
    if (severity === IncidentSeverity.SEV3) {
      return { policyId: null, firstTierAt: null };
    }

    const policy = await this.policyRepo.findOne({
      where: { workspaceId, isDefault: true },
    });

    return this.planForPolicy(policy);
  }

  async planForPolicyId(policyId: string | null): Promise<EscalationPlan> {
    if (!policyId) return { policyId: null, firstTierAt: null };

    const policy = await this.policyRepo.findOne({ where: { id: policyId } });
    return this.planForPolicy(policy);
  }

  private planForPolicy(policy: EscalationPolicyOrm | null): EscalationPlan {
    const firstTier = this.sortedTiers(policy)[0];
    if (!policy || !firstTier) return { policyId: policy?.id ?? null, firstTierAt: null };

    return {
      policyId: policy.id,
      firstTierAt: new Date(Date.now() + firstTier.delayMinutes * 60 * 1000),
    };
  }

  private sortedTiers(policy: EscalationPolicyOrm | null) {
    return [...(policy?.tiers ?? [])].sort((a, b) => a.order - b.order);
  }
}
