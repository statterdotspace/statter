import { act, renderHook, waitFor } from '@testing-library/react';
import { parseProgress, useOnboarding } from './use-onboarding';

let mockResults = [false, false, false, false];
jest.mock('@tanstack/react-query', () => ({
  useQueries: () => mockResults.map((data) => ({ data })),
}));
jest.mock('@/shared/api', () => ({
  monitorApi: {},
  notificationsApi: {},
  projectApi: {},
  statusPageApi: {},
}));

beforeEach(() => {
  localStorage.clear();
  mockResults = [false, false, false, false];
});

it('keeps newly completed onboarding visible and hides it on the next load', async () => {
  const { result, rerender, unmount } = renderHook(() => useOnboarding('workspace-a', 'user-a'));
  expect(result.current.hidden).toBe(false);
  mockResults = [true, true, true, true];
  rerender();
  await waitFor(() =>
    expect(Object.values(result.current.progress!.completed)).toEqual([true, true, true, true])
  );
  expect(result.current.hidden).toBe(false);
  unmount();

  const restored = renderHook(() => useOnboarding('workspace-a', 'user-a'));
  await waitFor(() => expect(restored.result.current.hidden).toBe(true));
});

it('does not hide partially completed onboarding on the next load', async () => {
  localStorage.setItem(
    'statter:onboarding:v1:user-a:workspace-a',
    JSON.stringify({ completed: { project: true } })
  );
  const { result } = renderHook(() => useOnboarding('workspace-a', 'user-a'));
  await waitFor(() => expect(result.current.progress?.completed.project).toBe(true));
  expect(result.current.hidden).toBe(false);
});

it('recovers from malformed storage and accepts only boolean completion values', () => {
  expect(parseProgress('{broken')).toEqual({ completed: {}, collapsed: false, dismissed: false });
  expect(
    parseProgress('{"completed":{"project":"true","monitor":true},"dismissed":"false"}')
  ).toMatchObject({ completed: { project: false, monitor: true }, dismissed: false });
});

it('persists confirmed creation and keeps it completed after the resource is removed', async () => {
  const { result, rerender, unmount } = renderHook(() => useOnboarding('workspace-a', 'user-a'));
  mockResults = [true, false, false, false];
  rerender();
  await waitFor(() => expect(result.current.progress?.completed.project).toBe(true));
  mockResults = [false, false, false, false];
  rerender();
  expect(result.current.progress?.completed.project).toBe(true);
  act(() => result.current.update({ dismissed: true }));
  unmount();
  const restored = renderHook(() => useOnboarding('workspace-a', 'user-a'));
  await waitFor(() =>
    expect(restored.result.current.progress).toMatchObject({
      completed: { project: true },
      dismissed: true,
    })
  );
});

it('isolates progress between workspaces and users', async () => {
  localStorage.setItem(
    'statter:onboarding:v1:user-a:workspace-a',
    JSON.stringify({ completed: { monitor: true }, dismissed: true })
  );
  const { result } = renderHook(() => useOnboarding('workspace-b', 'user-a'));
  const otherUser = renderHook(() => useOnboarding('workspace-a', 'user-b'));
  await waitFor(() => expect(result.current.progress?.dismissed).toBe(false));
  expect(result.current.progress?.completed.monitor).not.toBe(true);
  expect(otherUser.result.current.progress?.completed.monitor).not.toBe(true);
});
