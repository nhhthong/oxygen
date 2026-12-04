'use client';

import {useQueryClient} from '@tanstack/react-query';
import {useEffect} from 'react';
import {io} from 'socket.io-client';

const mockingEnabled = process.env.NEXT_PUBLIC_API_MOCKING !== 'disabled';

export function useWorkspaceRealtime(slug: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (mockingEnabled || !slug) return;

    const socket = io({path: '/socket.io', withCredentials: true});
    socket.on('connect', () => {
      socket.emit('workspace:join', {slug});
    });

    const invalidate = () => {
      void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks']});
    };
    socket.on('task:created', invalidate);
    socket.on('task:updated', invalidate);
    socket.on('task:commented', invalidate);

    return () => {
      socket.disconnect();
    };
  }, [queryClient, slug]);
}
