import {describe, expect, it} from 'vitest';
import {SaveLlmKeyRequest} from './llm';

describe('SaveLlmKeyRequest', () => {
  it('accepts an Anthropic key and trims it', () => {
    expect(SaveLlmKeyRequest.parse({provider: 'anthropic', apiKey: ' sk-ant-123456 '})).toEqual({provider: 'anthropic', apiKey: 'sk-ant-123456'});
  });

  it('needs an http(s) base URL for an OpenAI-compatible provider', () => {
    const key = {provider: 'openai-compatible', apiKey: 'sk-12345678'} as const;
    expect(SaveLlmKeyRequest.safeParse(key).success).toBe(false);
    expect(SaveLlmKeyRequest.safeParse({...key, baseUrl: 'ftp://example.com'}).success).toBe(false);
    expect(SaveLlmKeyRequest.parse({...key, baseUrl: 'https://api.example.com/v1'}).provider).toBe('openai-compatible');
  });

  it('rejects a short key', () => {
    expect(SaveLlmKeyRequest.safeParse({provider: 'anthropic', apiKey: 'short'}).success).toBe(false);
  });
});
