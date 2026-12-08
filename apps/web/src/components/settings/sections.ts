import {CommandLineIcon, KeyIcon, SparklesIcon, TagIcon, UserCircleIcon, UsersIcon} from '@heroicons/react/24/outline';

/** Settings sections in nav order; each ticket that builds a section adds it here. Not a client module: the settings index redirects with it on the server. */
export const SETTINGS_SECTIONS = [
  {id: 'profile', icon: UserCircleIcon},
  {id: 'members', icon: UsersIcon},
  {id: 'labels', icon: TagIcon},
  {id: 'tokens', icon: KeyIcon},
  {id: 'mcp', icon: CommandLineIcon},
  {id: 'llm', icon: SparklesIcon},
] as const;
