import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { StatusPageVisibility, WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { StatusPageFeaturesGuard } from './status-page-features.guard';

const run = (plan: WorkspacePlan, body: unknown, statusPage?: unknown) => {
  const request = {
    user: { id: 'u' },
    workspace: { id: 'ws', subscription: { plan, status: 'active' } } as unknown as WorkspaceOrm,
    body,
    statusPage,
  };
  return new StatusPageFeaturesGuard().canActivate({
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext);
};

describe('StatusPageFeaturesGuard', () => {
  const mode = useDeploymentMode();
  beforeEach(() => mode.set('cloud'));
  afterEach(mode.restore);

  it('cloud: enabling a gated feature keeps the plan wording', () => {
    expect(() => run(WorkspacePlan.PREMIUM, { customCss: 'a{}' })).toThrow(
      'Your current plan does not include custom CSS'
    );
  });

  it('cloud: re-sending the stored value on update is allowed, changing it is not', () => {
    const page = { customCss: 'a{}', visibility: StatusPageVisibility.PASSWORD };
    expect(run(WorkspacePlan.PREMIUM, { customCss: 'a{}', visibility: 'password' }, page)).toBe(true);
    expect(() => run(WorkspacePlan.PREMIUM, { customCss: 'b{}' }, page)).toThrow(ForbiddenException);
  });

  it('self-hosted: names the Enterprise license', () => {
    mode.set('self-hosted');
    expect(() => run(WorkspacePlan.PREMIUM, { customCss: 'a{}' })).toThrow(
      'An Enterprise license is required for custom CSS'
    );
  });
});
