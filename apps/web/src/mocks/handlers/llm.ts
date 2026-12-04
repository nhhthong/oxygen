import {LLM_KEY_MANAGERS, SaveLlmKeyRequest, type ApiErrorBody, type LlmKeySettings, type Workspace} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

/** The workspace's key as the browser may see it: only its last 4 characters. */
export function llmKeySettings(workspaceId: string): LlmKeySettings {
  const row = db.llmKeys.find((k) => k.workspaceId === workspaceId);
  return {key: row ? {provider: row.provider, last4: row.apiKey.slice(-4), baseUrl: row.baseUrl, updatedAt: row.updatedAt} : null};
}

/** Saves the workspace's key, replacing any earlier one. */
export function saveLlmKey(workspaceId: string, request: SaveLlmKeyRequest, now: Date): LlmKeySettings {
  const {provider, apiKey} = SaveLlmKeyRequest.parse(request);
  const baseUrl = request.provider === 'openai-compatible' ? request.baseUrl : null;
  db.llmKeys = db.llmKeys.filter((k) => k.workspaceId !== workspaceId);
  db.llmKeys.push({workspaceId, provider, apiKey, baseUrl, updatedAt: now.toISOString()});
  return llmKeySettings(workspaceId);
}

/**
 * Who may do what with a workspace's key. Any member reads it; only owners and admins change it.
 * A non-member gets the same answer as for a workspace that does not exist, so slugs do not leak.
 */
export function llmKeyAccess(userId: string | null, slug: unknown, write: boolean): {workspace: Workspace} | {code: string; status: number} {
  if (!userId) return {code: 'unauthenticated', status: 401};
  const workspace = db.workspaces.find((w) => w.slug === slug);
  const membership = workspace && db.memberships.find((m) => m.workspaceId === workspace.id && m.userId === userId);
  if (!workspace || !membership) return {code: 'workspace_not_found', status: 404};
  if (write && !(LLM_KEY_MANAGERS as readonly string[]).includes(membership.role)) return {code: 'forbidden', status: 403};
  return {workspace};
}

export const llmHandlers = [
  http.get('*/api/workspaces/:slug/llm-key', ({params}) => {
    const access = llmKeyAccess(db.sessionUserId, params.slug, false);
    if ('code' in access) return error(access.code, access.status);
    return HttpResponse.json(llmKeySettings(access.workspace.id));
  }),
  http.put('*/api/workspaces/:slug/llm-key', async ({params, request}) => {
    const access = llmKeyAccess(db.sessionUserId, params.slug, true);
    if ('code' in access) return error(access.code, access.status);
    const {workspace} = access;
    const parsed = SaveLlmKeyRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    return HttpResponse.json(saveLlmKey(workspace.id, parsed.data, new Date()));
  }),
  http.delete('*/api/workspaces/:slug/llm-key', ({params}) => {
    const access = llmKeyAccess(db.sessionUserId, params.slug, true);
    if ('code' in access) return error(access.code, access.status);
    db.llmKeys = db.llmKeys.filter((k) => k.workspaceId !== access.workspace.id);
    return new HttpResponse(null, {status: 204});
  }),
];
