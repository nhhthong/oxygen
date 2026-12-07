import {LLM_KEY_MANAGERS, SaveLlmKeyRequest, type ApiErrorBody, type LlmKeySettings} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';
import {workspaceAccess} from './access';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

/** The workspace's key as the browser may see it: only its last 4 characters. */
export function llmKeySettings(workspaceId: string): LlmKeySettings {
  const row = db.llmKeys.find((k) => k.workspaceId === workspaceId);
  return {key: row ? {provider: row.provider, last4: row.apiKey.slice(-4), baseUrl: row.baseUrl, model: row.model, updatedAt: row.updatedAt} : null};
}

/** Saves the workspace's key, replacing any earlier one. */
export function saveLlmKey(workspaceId: string, request: SaveLlmKeyRequest, now: Date): LlmKeySettings {
  const {provider, apiKey} = SaveLlmKeyRequest.parse(request);
  const baseUrl = request.provider === 'openai-compatible' ? request.baseUrl : null;
  db.llmKeys = db.llmKeys.filter((k) => k.workspaceId !== workspaceId);
  db.llmKeys.push({workspaceId, provider, apiKey, baseUrl, model: request.model || null, updatedAt: now.toISOString()});
  return llmKeySettings(workspaceId);
}

/** Any member reads the key; only owners and admins change it. */
export const llmKeyAccess = (userId: string | null, slug: unknown, write: boolean) =>
  workspaceAccess(userId, slug, write ? LLM_KEY_MANAGERS : undefined);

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
