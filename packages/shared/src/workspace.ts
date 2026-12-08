import {z} from 'zod';
import {Email} from './auth';
import {Project} from './project';

/**
 * Top-level route names a workspace slug may not take: the slug is the first URL segment (`/[ws]/...`).
 * Keep in sync with the top-level routes in `apps/web/src/app`.
 */
export const RESERVED_SLUGS = [
  'api',
  'mcp',
  'login',
  'logout',
  'signup',
  'onboarding',
  'forgot-password',
  'reset-password',
  'verify-email',
  'invite',
  'settings',
  'admin',
  'help',
  'docs',
  'new',
] as const;

export const WorkspaceSlug = z
  .string()
  .min(3)
  .max(32)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase letters, digits and single hyphens')
  .refine((slug) => !(RESERVED_SLUGS as readonly string[]).includes(slug), 'reserved');

export const WorkspaceRole = z.enum(['owner', 'admin', 'member', 'guest']);
export type WorkspaceRole = z.infer<typeof WorkspaceRole>;

export const Workspace = z.object({
  id: z.string(),
  slug: WorkspaceSlug,
  name: z.string().min(1).max(64),
});
export type Workspace = z.infer<typeof Workspace>;

/** Body of `GET /api/workspaces/:slug`. */
export const WorkspaceHome = z.object({
  workspace: Workspace,
  projects: z.array(Project),
});
export type WorkspaceHome = z.infer<typeof WorkspaceHome>;

/** A workspace as listed in the session: enough to route the user into it. */
export const WorkspaceMembership = z.object({
  slug: WorkspaceSlug,
  name: z.string(),
  role: WorkspaceRole,
});
export type WorkspaceMembership = z.infer<typeof WorkspaceMembership>;

/** Turns a workspace name into a slug candidate: "Công ty Mặt Trời" → "cong-ty-mat-troi". */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/, '');
}

/** Body of `POST /api/workspaces`. */
export const CreateWorkspaceRequest = z.object({
  name: z.string().trim().min(1).max(64),
  slug: WorkspaceSlug,
});
export type CreateWorkspaceRequest = z.infer<typeof CreateWorkspaceRequest>;

/** A person in the workspace, as other members see them. */
export const WorkspaceMember = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: WorkspaceRole,
});
export type WorkspaceMember = z.infer<typeof WorkspaceMember>;

export const MemberList = z.object({members: z.array(WorkspaceMember)});
export type MemberList = z.infer<typeof MemberList>;

/** Roles that manage members: invite, change roles, remove. Only an Owner grants or changes the Owner role. */
export const MEMBER_MANAGERS = ['owner', 'admin'] as const;

/** Roles that can create or edit projects, tasks, comments, and attachments (Guests are read-only). */
export const WORKSPACE_WRITERS = ['owner', 'admin', 'member'] as const;

/** Body of `PATCH /api/workspaces/:slug/members/:userId`. */
export const UpdateMemberRoleRequest = z.object({role: WorkspaceRole});
export type UpdateMemberRoleRequest = z.infer<typeof UpdateMemberRoleRequest>;

/** `GET /api/workspaces/:slug/invites`: invitations sent and not yet accepted. */
export const InviteList = z.object({invites: z.array(z.object({email: Email}))});
export type InviteList = z.infer<typeof InviteList>;

/** `GET /api/invites/:token`: public preview of a pending workspace invite. */
export const InvitePreviewResponse = z.object({
  workspaceName: z.string(),
  workspaceSlug: WorkspaceSlug,
  email: Email,
  expiresAt: z.iso.datetime(),
});
export type InvitePreviewResponse = z.infer<typeof InvitePreviewResponse>;

/** `POST /api/invites/:token/accept`: workspace joined after accepting an invite. */
export const AcceptInviteResponse = z.object({
  workspace: Workspace,
});
export type AcceptInviteResponse = z.infer<typeof AcceptInviteResponse>;
