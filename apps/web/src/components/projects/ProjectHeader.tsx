'use client';

import {useTranslations} from 'next-intl';
import type {ProjectSummary} from '@oxygen-pm/shared';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';

/** Project name, key, status and description above its views. */
export function ProjectHeader({project}: {project: ProjectSummary}) {
  const t = useTranslations('Projects');
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center">
        <Badge variant={project.color} label={project.key} />
        <Heading level={1}>{project.name}</Heading>
        <Badge label={t(`status.${project.status}`)} />
      </HStack>
      {project.description && (
        <Text type="body" color="secondary">
          {project.description}
        </Text>
      )}
    </VStack>
  );
}
