import {SaveLlmKeyRequest, type ApiErrorBody, type LlmKeySettings} from '@oxygen-pm/shared';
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

const workspaceOf = (slug: unknown) => db.workspaces.find((w) => w.slug === slug);

export const llmHandlers = [
  http.get('*/api/workspaces/:slug/llm-key', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = workspaceOf(params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    return HttpResponse.json(llmKeySettings(workspace.id));
  }),
  http.put('*/api/workspaces/:slug/llm-key', async ({params, request}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = workspaceOf(params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const parsed = SaveLlmKeyRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    return HttpResponse.json(saveLlmKey(workspace.id, parsed.data, new Date()));
  }),
  http.delete('*/api/workspaces/:slug/llm-key', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = workspaceOf(params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    db.llmKeys = db.llmKeys.filter((k) => k.workspaceId !== workspace.id);
    return new HttpResponse(null, {status: 204});
  }),
];
