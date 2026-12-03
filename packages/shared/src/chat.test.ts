import {describe, expect, it} from 'vitest';
import {SendMessageRequest, conversationTitle} from './chat';

describe('SendMessageRequest', () => {
  it('trims the text', () => {
    expect(SendMessageRequest.parse({text: '  hello '})).toEqual({text: 'hello'});
  });

  it('rejects blank and over-long text', () => {
    expect(SendMessageRequest.safeParse({text: '   '}).success).toBe(false);
    expect(SendMessageRequest.safeParse({text: 'x'.repeat(4001)}).success).toBe(false);
  });
});

describe('conversationTitle', () => {
  it('uses the first line of the first message, cut to 60 characters', () => {
    expect(conversationTitle('Plan my day\nwith details')).toBe('Plan my day');
    expect(conversationTitle('a'.repeat(80))).toBe(`${'a'.repeat(59)}…`);
  });
});
