import {EventEmitter} from 'node:events';
import {QueryClient} from '@tanstack/react-query';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {connectWorkspaceRealtime} from './realtime';

class FakeSocket extends EventEmitter {
  emitted: Array<{event: string; payload: unknown}> = [];
  disconnected = false;

  override emit(event: string, ...args: unknown[]): boolean {
    this.emitted.push({event, payload: args[0]});
    return true;
  }

  trigger(event: string, payload?: unknown) {
    super.emit(event, payload);
  }

  disconnect() {
    this.disconnected = true;
    return this;
  }
}

describe('connectWorkspaceRealtime', () => {
  const originalMocking = process.env.NEXT_PUBLIC_API_MOCKING;

  afterEach(() => {
    if (originalMocking === undefined) {
      delete process.env.NEXT_PUBLIC_API_MOCKING;
    } else {
      process.env.NEXT_PUBLIC_API_MOCKING = originalMocking;
    }
  });

  it('does not connect when mocking is enabled or slug is empty', () => {
    const queryClient = new QueryClient();
    const createSocket = vi.fn();

    delete process.env.NEXT_PUBLIC_API_MOCKING;
    const stop1 = connectWorkspaceRealtime(queryClient, 'acme', createSocket as never);
    stop1();
    expect(createSocket).not.toHaveBeenCalled();

    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const stop2 = connectWorkspaceRealtime(queryClient, '', createSocket as never);
    stop2();
    expect(createSocket).not.toHaveBeenCalled();
  });

  it('connects with credentials, joins workspace room on connect, and disconnects on cleanup', () => {
    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const queryClient = new QueryClient();
    const socket = new FakeSocket();
    const createSocket = vi.fn(() => socket);

    const disconnect = connectWorkspaceRealtime(queryClient, 'acme', createSocket as never);

    expect(createSocket).toHaveBeenCalledWith({path: '/socket.io', withCredentials: true});
    socket.trigger('connect');
    expect(socket.emitted).toEqual([{event: 'workspace:join', payload: {slug: 'acme'}}]);

    disconnect();
    expect(socket.disconnected).toBe(true);
  });

  it('invalidates tasks, dashboard, projects, and home on task:created, task:updated, and task:commented', () => {
    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const socket = new FakeSocket();

    const disconnect = connectWorkspaceRealtime(queryClient, 'acme', (() => socket) as never);

    for (const event of ['task:created', 'task:updated', 'task:commented'] as const) {
      invalidateSpy.mockClear();
      socket.trigger(event, {key: 'OXY-1'});
      const keys = invalidateSpy.mock.calls.map(([arg]) => arg?.queryKey);
      expect(keys).toEqual([
        ['workspaces', 'acme', 'tasks'],
        ['workspaces', 'acme', 'dashboard'],
        ['workspaces', 'acme', 'projects'],
        ['workspaces', 'acme', 'home'],
      ]);
    }

    disconnect();
  });

  it('cancels and marks deleted task detail stale with refetchType none without refetching it on task:deleted', () => {
    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const queryClient = new QueryClient();
    queryClient.setQueryData(['workspaces', 'acme', 'tasks', 'detail', 'OXY-1'], {task: {key: 'OXY-1'}});
    queryClient.setQueryData(['workspaces', 'acme', 'tasks', 'detail', 'OXY-2'], {task: {key: 'OXY-2'}});
    queryClient.setQueryData(['workspaces', 'acme', 'tasks', {status: 'open'}], {tasks: []});

    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const socket = new FakeSocket();

    const disconnect = connectWorkspaceRealtime(queryClient, 'acme', (() => socket) as never);
    socket.trigger('task:deleted', {key: 'OXY-1'});

    expect(cancelSpy).toHaveBeenCalledWith({queryKey: ['workspaces', 'acme', 'tasks', 'detail', 'OXY-1']});
    expect(invalidateSpy.mock.calls[0]?.[0]).toEqual({
      queryKey: ['workspaces', 'acme', 'tasks', 'detail', 'OXY-1'],
      refetchType: 'none',
    });

    const listInvalidation = invalidateSpy.mock.calls[1]?.[0];
    expect(listInvalidation?.queryKey).toEqual(['workspaces', 'acme', 'tasks']);
    expect(typeof listInvalidation?.predicate).toBe('function');

    const deletedDetailQuery = queryClient.getQueryCache().find({
      queryKey: ['workspaces', 'acme', 'tasks', 'detail', 'OXY-1'],
    })!;
    const otherDetailQuery = queryClient.getQueryCache().find({
      queryKey: ['workspaces', 'acme', 'tasks', 'detail', 'OXY-2'],
    })!;
    const listQuery = queryClient.getQueryCache().find({
      queryKey: ['workspaces', 'acme', 'tasks', {status: 'open'}],
    })!;

    expect(listInvalidation?.predicate?.(deletedDetailQuery)).toBe(false);
    expect(listInvalidation?.predicate?.(otherDetailQuery)).toBe(true);
    expect(listInvalidation?.predicate?.(listQuery)).toBe(true);

    const remainingKeys = invalidateSpy.mock.calls.slice(2).map(([arg]) => arg?.queryKey);
    expect(remainingKeys).toEqual([
      ['workspaces', 'acme', 'dashboard'],
      ['workspaces', 'acme', 'projects'],
      ['workspaces', 'acme', 'home'],
    ]);

    disconnect();
  });

  it('invalidates workspace on project:created/updated and excludes deleted project detail on project:deleted', () => {
    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const queryClient = new QueryClient();
    queryClient.setQueryData(['workspaces', 'acme', 'projects', 'OXY'], {project: {key: 'OXY'}});
    queryClient.setQueryData(['workspaces', 'acme', 'projects'], {projects: []});

    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const socket = new FakeSocket();

    const disconnect = connectWorkspaceRealtime(queryClient, 'acme', (() => socket) as never);

    for (const event of ['project:created', 'project:updated'] as const) {
      invalidateSpy.mockClear();
      socket.trigger(event, {key: 'OXY'});
      expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['workspaces', 'acme']});
    }

    cancelSpy.mockClear();
    invalidateSpy.mockClear();
    socket.trigger('project:deleted', {key: 'OXY'});

    expect(cancelSpy).toHaveBeenCalledWith({queryKey: ['workspaces', 'acme', 'projects', 'OXY']});
    expect(invalidateSpy.mock.calls[0]?.[0]).toEqual({
      queryKey: ['workspaces', 'acme', 'projects', 'OXY'],
      refetchType: 'none',
    });

    const wsInvalidation = invalidateSpy.mock.calls[1]?.[0];
    expect(wsInvalidation?.queryKey).toEqual(['workspaces', 'acme']);
    expect(typeof wsInvalidation?.predicate).toBe('function');

    const deletedProjQuery = queryClient.getQueryCache().find({
      queryKey: ['workspaces', 'acme', 'projects', 'OXY'],
    })!;
    const projectsListQuery = queryClient.getQueryCache().find({
      queryKey: ['workspaces', 'acme', 'projects'],
      exact: true,
    })!;

    expect(wsInvalidation?.predicate?.(deletedProjQuery)).toBe(false);
    expect(wsInvalidation?.predicate?.(projectsListQuery)).toBe(true);

    disconnect();
  });

  it('invalidates notifications on notification:created', () => {
    process.env.NEXT_PUBLIC_API_MOCKING = 'disabled';
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const socket = new FakeSocket();

    const disconnect = connectWorkspaceRealtime(queryClient, 'acme', (() => socket) as never);
    socket.trigger('notification:created', {id: 'notif_1'});

    expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['workspaces', 'acme', 'notifications']});
    disconnect();
  });
});
