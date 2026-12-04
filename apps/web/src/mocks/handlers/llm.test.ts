import {afterEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {llmKeyAccess, llmKeySettings, saveLlmKey} from './llm';

const now = new Date('2026-12-04T12:00:00.000Z');

afterEach(() => {
  db.llmKeys = [];
});

describe('workspace LLM key', () => {
  it('stores the key and answers only its last 4 characters', () => {
    expect(llmKeySettings('w_acme')).toEqual({key: null});
    const saved = saveLlmKey('w_acme', {provider: 'anthropic', apiKey: 'sk-ant-secret-wxyz'}, now);
    expect(saved).toEqual({key: {provider: 'anthropic', last4: 'wxyz', baseUrl: null, updatedAt: now.toISOString()}});
    expect(JSON.stringify(saved)).not.toContain('secret');
  });

  it('replaces the earlier key and keeps the base URL of an OpenAI-compatible one', () => {
    saveLlmKey('w_acme', {provider: 'anthropic', apiKey: 'sk-ant-secret-wxyz'}, now);
    const saved = saveLlmKey('w_acme', {provider: 'openai-compatible', apiKey: 'sk-openai-1234', baseUrl: 'https://llm.example.com/v1'}, now);
    expect(saved.key).toMatchObject({provider: 'openai-compatible', last4: '1234', baseUrl: 'https://llm.example.com/v1'});
    expect(db.llmKeys).toHaveLength(1);
  });

  it('refuses an OpenAI-compatible key without a base URL', () => {
    // @ts-expect-error: the request type requires baseUrl too.
    expect(() => saveLlmKey('w_acme', {provider: 'openai-compatible', apiKey: 'sk-openai-1234'}, now)).toThrow();
  });
});

describe('llmKeyAccess', () => {
  it('lets any member read, and only owners and admins change the key', () => {
    expect(llmKeyAccess('u_ada', 'acme', true)).toEqual({workspace: expect.objectContaining({slug: 'acme'})}); // owner
    expect(llmKeyAccess('u_p1', 'acme', true)).toEqual({workspace: expect.objectContaining({slug: 'acme'})}); // admin
    expect(llmKeyAccess('u_p2', 'acme', false)).toEqual({workspace: expect.objectContaining({slug: 'acme'})}); // member reads
    expect(llmKeyAccess('u_p2', 'acme', true)).toEqual({code: 'forbidden', status: 403});
  });

  it('answers a non-member as if the workspace did not exist', () => {
    db.users.push({id: 'u_outsider', name: 'Out Sider', email: 'out@example.com', password: 'x'});
    try {
      expect(llmKeyAccess('u_outsider', 'acme', false)).toEqual({code: 'workspace_not_found', status: 404});
      expect(llmKeyAccess('u_outsider', 'nope', false)).toEqual({code: 'workspace_not_found', status: 404});
      expect(llmKeyAccess(null, 'acme', false)).toEqual({code: 'unauthenticated', status: 401});
    } finally {
      db.users.pop();
    }
  });
});
