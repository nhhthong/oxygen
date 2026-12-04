import {afterEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {llmKeySettings, saveLlmKey} from './llm';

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
