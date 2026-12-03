import {isOpenStatus, type Task} from '@oxygen-pm/shared';
import type {MockProject} from './db';

export type AssistantContext = {userId: string; today: string; tasks: Task[]; projects: MockProject[]};

export const FALLBACK_REPLY =
  'I am a preview of the Oxygen assistant and can only answer a few questions yet: try "my tasks", "overdue" or "projects". Full answers arrive when the workspace connects its LLM key.';

/** Canned replies built from workspace data, until the real assistant (backend phase) answers. */
export function assistantReply(text: string, {userId, today, tasks, projects}: AssistantContext): string {
  const q = text.toLowerCase();
  const open = tasks.filter((t) => isOpenStatus(t.status));

  if (/overdue|late|quá hạn|trễ/.test(q)) {
    const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < today);
    return `${overdue.length} open tasks in this workspace are overdue.`;
  }
  if (/my tasks|my day|today|việc của tôi|hôm nay/.test(q)) {
    const mine = open
      .filter((t) => t.assigneeId === userId)
      .toSorted((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
    if (mine.length === 0) return 'You have no open tasks.';
    const next = mine[0]!;
    return `You have ${mine.length} open tasks. Next due: ${next.key} "${next.title}"${next.dueDate ? ` on ${next.dueDate}` : ''}.`;
  }
  if (/project|dự án/.test(q)) {
    return `This workspace has ${projects.length} projects: ${projects.map((p) => `${p.name} (${p.key})`).join(', ')}.`;
  }
  return FALLBACK_REPLY;
}
