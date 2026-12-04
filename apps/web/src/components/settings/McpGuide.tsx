'use client';

import {useSyncExternalStore} from 'react';
import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Code} from '@astryxdesign/core/Code';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {List, ListItem} from '@astryxdesign/core/List';

/** The MCP tools an agent gets (DECISIONS, AI), by kind. */
const TOOLS = {
  read: ['list_projects', 'list_tasks', 'get_task', 'search'],
  write: ['create_task', 'update_task', 'assign', 'comment'],
} as const;

const noop = () => () => {};
/** The MCP endpoint on this deployment's origin; empty on the server, where there is no window. */
const useServerUrl = () => useSyncExternalStore(noop, () => `${window.location.origin}/mcp`, () => '');

/** How to connect an AI agent over MCP: a token, the server URL, client config and the tools it offers. */
export function McpGuide({ws}: {ws: string}) {
  const t = useTranslations('Settings.mcp');
  const url = useServerUrl();
  const token = t('tokenPlaceholder');
  const claudeCode = `claude mcp add --transport http oxygen ${url} \\\n  --header "Authorization: Bearer ${token}"`;
  // Claude Desktop reaches remote servers through mcp-remote; the env form avoids its Windows spaces-in-args bug.
  const claudeDesktop = JSON.stringify(
    {mcpServers: {oxygen: {command: 'npx', args: ['mcp-remote', url, '--header', 'Authorization:${AUTH_HEADER}'], env: {AUTH_HEADER: `Bearer ${token}`}}}},
    null,
    2,
  );

  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={2}>{t('title')}</Heading>
        <Text type="body" color="secondary">
          {t('description')}
        </Text>
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{t('step1.title')}</Heading>
        <Text type="body">
          {t.rich('step1.body', {link: (chunks) => <Link href={`/${ws}/settings/tokens`}>{chunks}</Link>})}
        </Text>
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{t('step2.title')}</Heading>
        <Text type="body">{t('step2.body')}</Text>
        <CodeBlock code={url} title={t('serverUrl')} hasLanguageLabel={false} width="100%" />
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{t('step3.title')}</Heading>
        <Text type="body">{t('step3.claudeCode')}</Text>
        <CodeBlock code={claudeCode} language="bash" title="Claude Code" width="100%" isWrapped />
        <Text type="body">{t.rich('step3.claudeDesktop', {code: (chunks) => <Code>{chunks}</Code>})}</Text>
        <CodeBlock code={claudeDesktop} language="json" title="claude_desktop_config.json" width="100%" />
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{t('tools.title')}</Heading>
        <Text type="body">{t('tools.body')}</Text>
        {(['read', 'write'] as const).map((kind) => (
          <VStack key={kind} gap={1}>
            <Heading level={4}>{t(`tools.${kind}`)}</Heading>
            <List aria-label={t(`tools.${kind}`)}>
              {TOOLS[kind].map((tool) => (
                <ListItem key={tool} label={<Code>{tool}</Code>} description={t(`tools.descriptions.${tool}`)} />
              ))}
            </List>
          </VStack>
        ))}
      </VStack>
    </VStack>
  );
}
