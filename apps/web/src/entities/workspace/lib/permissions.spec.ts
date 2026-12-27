import { canWriteWorkspace } from './permissions';

describe('canWriteWorkspace', () => {
  it('lets owners and admins write, like WorkspaceWriteGuard', () => {
    expect(canWriteWorkspace('owner')).toBe(true);
    expect(canWriteWorkspace('admin')).toBe(true);
    expect(canWriteWorkspace('member')).toBe(false);
    expect(canWriteWorkspace(null)).toBe(false);
  });
});
