'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {AdjustmentsHorizontalIcon, PencilSquareIcon, TrashIcon} from '@heroicons/react/24/outline';
import {MEMBER_MANAGERS, type ProjectSummary, type TaskStatus, type WorkspaceMember} from '@oxygen-pm/shared';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useSession} from '@/api/auth';
import {DeleteProjectDialog} from './DeleteProjectDialog';
import {EditProjectDialog} from './EditProjectDialog';
import {ProjectStatusesDialog} from './ProjectStatusesDialog';

/** Project name, key, status, edit/statuses/delete actions (Owner/Admin), and description above its views. */
export function ProjectHeader({
  ws,
  project,
  statuses,
  members,
}: {
  ws: string;
  project: ProjectSummary;
  statuses: TaskStatus[];
  members: WorkspaceMember[];
}) {
  const t = useTranslations('Projects');
  const [editOpen, setEditOpen] = useState(false);
  const [statusesOpen, setStatusesOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const myRole = useSession().data?.workspaces.find((w) => w.slug === ws)?.role;
  const canEdit = myRole !== undefined && (MEMBER_MANAGERS as readonly string[]).includes(myRole);

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" hAlign="between">
        <HStack gap={2} vAlign="center">
          <Badge variant={project.color} label={project.key} data-color={project.color} />
          <Heading level={1}>{project.name}</Heading>
          <Badge label={t(`status.${project.status}`)} />
          {project.visibility === 'private' && <Badge label={t('visibility.private')} />}
        </HStack>
        {canEdit && (
          <HStack gap={2} vAlign="center">
            <Button
              label={t('statuses.button')}
              variant="secondary"
              icon={<Icon icon={AdjustmentsHorizontalIcon} size="sm" />}
              onClick={() => setStatusesOpen(true)}
            />
            <Button
              label={t('edit.button')}
              variant="secondary"
              icon={<Icon icon={PencilSquareIcon} size="sm" />}
              onClick={() => setEditOpen(true)}
            />
            <Button
              label={t('delete.button')}
              variant="ghost"
              icon={<Icon icon={TrashIcon} size="sm" />}
              onClick={() => {
                setDeleteError(false);
                setDeleteOpen(true);
              }}
            />
          </HStack>
        )}
      </HStack>
      {deleteError && <Banner status="error" title={t('delete.errors.failed')} />}
      {project.description && (
        <Text type="body" color="secondary">
          {project.description}
        </Text>
      )}
      {canEdit && (
        <>
          <ProjectStatusesDialog
            ws={ws}
            projectKey={project.key}
            statuses={statuses}
            isOpen={statusesOpen}
            onOpenChange={setStatusesOpen}
          />
          <EditProjectDialog ws={ws} project={project} members={members} isOpen={editOpen} onOpenChange={setEditOpen} />
          <DeleteProjectDialog
            ws={ws}
            project={project}
            isOpen={deleteOpen}
            onOpenChange={setDeleteOpen}
            onError={() => setDeleteError(true)}
          />
        </>
      )}
    </VStack>
  );
}
