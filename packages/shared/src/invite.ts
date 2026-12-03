import {z} from 'zod';
import {Email} from './auth';

export const MAX_INVITES_PER_REQUEST = 20;

/** Splits pasted text on commas, semicolons, whitespace and newlines; drops empties. */
export function parseEmailList(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Body of `POST /api/workspaces/:slug/invites`. New members join as `member`. */
export const InviteMembersRequest = z.object({
  emails: z
    .array(Email)
    .min(1)
    .max(MAX_INVITES_PER_REQUEST)
    .refine((emails) => new Set(emails.map((e) => e.toLowerCase())).size === emails.length, 'duplicate'),
});
export type InviteMembersRequest = z.infer<typeof InviteMembersRequest>;

export const InviteMembersResponse = z.object({
  invited: z.number().int().nonnegative(),
});
export type InviteMembersResponse = z.infer<typeof InviteMembersResponse>;
