'use client';

import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import type {ProjectSummary} from '@oxygen-pm/shared';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useDeleteProject} from '@/api/projects';

/** Confirmation dialog for permanently deleting a project and all its tasks/attachments. */
export function DeleteProjectDialog({
  ws,
  project,
  isOpen,
  onOpenChange,
  onError,
}: {
  ws: string;
  project: ProjectSummary;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onError?: () => void;
}) {
  const t = useTranslations('Projects.delete');
  const router = useRouter();
  const remove = useDeleteProject(ws, project.key);

  const confirmDelete = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        onOpenChange(false);
        router.replace(`/${ws}/projects`);
      },
      onError: () => {
        onOpenChange(false);
        onError?.();
      },
    });

  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={t('dialogTitle', {name: project.name})}
      description={t('description', {key: project.key})}
      actionLabel={t('confirm')}
      cancelLabel={t('cancel')}
      actionVariant="destructive"
      isActionLoading={remove.isPending}
      onAction={confirmDelete}
    />
  );
}
