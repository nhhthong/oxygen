'use client';

import {useQueryClient, type QueryClient} from '@tanstack/react-query';
import {useEffect} from 'react';
import {io} from 'socket.io-client';

type KeyedPayload = {key?: unknown};

function extractKey(payload: unknown): string | undefined {
  if (payload !== null && typeof payload === 'object') {
    const key = (payload as KeyedPayload).key;
    if (typeof key === 'string' && key) return key;
  }
  return undefined;
}

export function connectWorkspaceRealtime(
  queryClient: QueryClient,
  slug: string,
  createSocket: typeof io = io,
): () => void {
  if (process.env.NEXT_PUBLIC_API_MOCKING !== 'disabled' || !slug) {
    return () => {};
  }

  const socket = createSocket({path: '/socket.io', withCredentials: true});
  socket.on('connect', () => {
    socket.emit('workspace:join', {slug});
  });

  const invalidateTaskAggregates = () => {
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'dashboard']});
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'projects']});
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'home']});
  };

  const onTaskChanged = () => {
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks']});
    invalidateTaskAggregates();
  };

  const onTaskDeleted = (payload?: unknown) => {
    const key = extractKey(payload);
    if (key) {
      const detailKey = ['workspaces', slug, 'tasks', 'detail', key] as const;
      void queryClient.cancelQueries({queryKey: detailKey});
      void queryClient.invalidateQueries({queryKey: detailKey, refetchType: 'none'});
    }
    void queryClient.invalidateQueries({
      queryKey: ['workspaces', slug, 'tasks'],
      predicate: (q) => !(key && q.queryKey[3] === 'detail' && q.queryKey[4] === key),
    });
    invalidateTaskAggregates();
  };

  const onProjectChanged = () => {
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug]});
  };

  const onProjectDeleted = (payload?: unknown) => {
    const key = extractKey(payload);
    if (key) {
      const detailKey = ['workspaces', slug, 'projects', key] as const;
      void queryClient.cancelQueries({queryKey: detailKey});
      void queryClient.invalidateQueries({queryKey: detailKey, refetchType: 'none'});
    }
    void queryClient.invalidateQueries({
      queryKey: ['workspaces', slug],
      predicate: (q) => !(key && q.queryKey[2] === 'projects' && q.queryKey[3] === key),
    });
  };

  const onNotificationCreated = () => {
    void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'notifications']});
  };

  socket.on('task:created', onTaskChanged);
  socket.on('task:updated', onTaskChanged);
  socket.on('task:commented', onTaskChanged);
  socket.on('task:deleted', onTaskDeleted);
  socket.on('project:created', onProjectChanged);
  socket.on('project:updated', onProjectChanged);
  socket.on('project:deleted', onProjectDeleted);
  socket.on('notification:created', onNotificationCreated);

  return () => {
    socket.disconnect();
  };
}

export function useWorkspaceRealtime(slug: string) {
  const queryClient = useQueryClient();

  useEffect(() => connectWorkspaceRealtime(queryClient, slug), [queryClient, slug]);
}
