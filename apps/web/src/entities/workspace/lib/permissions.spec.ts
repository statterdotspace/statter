import { canManageMember, canWriteWorkspace } from './permissions';

describe('canWriteWorkspace', () => {
  it('lets owners and admins write, like WorkspaceWriteGuard', () => {
    expect(canWriteWorkspace('owner')).toBe(true);
    expect(canWriteWorkspace('admin')).toBe(true);
    expect(canWriteWorkspace('member')).toBe(false);
    expect(canWriteWorkspace(null)).toBe(false);
  });
});

describe('canManageMember', () => {
  it('lets owners manage everyone and admins only plain members', () => {
    expect(canManageMember('owner', 'owner')).toBe(true);
    expect(canManageMember('owner', 'admin')).toBe(true);
    expect(canManageMember('admin', 'member')).toBe(true);
    expect(canManageMember('admin', 'admin')).toBe(false);
    expect(canManageMember('admin', 'owner')).toBe(false);
    expect(canManageMember('member', 'member')).toBe(false);
    expect(canManageMember(null, 'member')).toBe(false);
  });
});
