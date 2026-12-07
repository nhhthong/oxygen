import {z} from 'zod';

/** The assistant's model provider: Anthropic, or any OpenAI-compatible API at a base URL. */
export const LlmProvider = z.enum(['anthropic', 'openai-compatible']);
export type LlmProvider = z.infer<typeof LlmProvider>;

const ApiKey = z.string().trim().min(8).max(512);

/** The provider's model id; left out or empty means the assistant's default for that provider. */
const Model = z.string().trim().max(100).optional();

/** The key travels to this URL: https, or plain http only to this machine (a local model server). */
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
export const LlmBaseUrl = z.url({protocol: /^https?$/}).refine((url) => {
  // Zod runs refinements even after the url check failed: an unparsable value must not throw here.
  if (!URL.canParse(url)) return false;
  const {protocol, hostname} = new URL(url);
  return protocol === 'https:' || LOCAL_HOSTS.includes(hostname);
}, 'https, or http to localhost');

/** Workspace roles that may save, replace or remove the LLM key: it decides where the assistant sends workspace data. */
export const LLM_KEY_MANAGERS = ['owner', 'admin'] as const;

/** Body of `PUT /api/workspaces/:slug/llm-key`. An OpenAI-compatible provider needs its base URL. */
export const SaveLlmKeyRequest = z.discriminatedUnion('provider', [
  z.object({provider: z.literal('anthropic'), apiKey: ApiKey, model: Model}),
  z.object({provider: z.literal('openai-compatible'), apiKey: ApiKey, baseUrl: LlmBaseUrl, model: Model}),
]);
export type SaveLlmKeyRequest = z.input<typeof SaveLlmKeyRequest>;

/** `GET` and `PUT /api/workspaces/:slug/llm-key`: the saved key, never sent back whole; `key: null` when none is saved. */
export const LlmKeySettings = z.object({
  key: z
    .object({
      provider: LlmProvider,
      /** The key's last 4 characters, to recognise it. */
      last4: z.string().length(4),
      baseUrl: z.string().nullable(),
      model: z.string().nullable(),
      updatedAt: z.iso.datetime(),
    })
    .nullable(),
});
export type LlmKeySettings = z.infer<typeof LlmKeySettings>;
