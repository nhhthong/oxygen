"use client";

import { useTranslations } from "next-intl";
import type { ProjectSummary, WorkspaceMember } from "@oxygen-pm/shared";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Badge } from "@astryxdesign/core/Badge";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { STATUS_DOT } from "./ProjectsTable";

/** Projects as cards: key, name, status, progress, open tasks and lead. A card opens the project. */
export function ProjectsGrid({
  ws,
  projects,
  members,
}: {
  ws: string;
  projects: ProjectSummary[];
  members: WorkspaceMember[];
}) {
  const t = useTranslations("Projects");
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name;
  return (
    <VStack padding={4}>
      <Grid
        columns={{ minWidth: 280 }}
        gap={3}
        role="list"
        aria-label={t("title")}
      >
        {[...projects]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => (
            <div role="listitem" key={p.id}>
              <ClickableCard
                label={p.name}
                href={`/${ws}/projects/${p.key}`}
                padding={4}
              >
                <VStack gap={3}>
                  <HStack gap={2} vAlign="center">
                    <Badge variant={p.color} label={p.key} />
                    <Heading level={2}>{p.name}</Heading>
                  </HStack>
                  <HStack gap={2} vAlign="center">
                    <StatusDot
                      variant={STATUS_DOT[p.status]}
                      label={t(`status.${p.status}`)}
                    />
                    <Text type="body">{t(`status.${p.status}`)}</Text>
                  </HStack>
                  <ProgressBar
                    label={t("progressLabel", { name: p.name })}
                    isLabelHidden
                    hasValueLabel
                    value={p.progress}
                  />
                  <HStack hAlign="between">
                    <Text type="supporting" color="secondary">
                      {t("openTasksCount", { count: p.openTasks })}
                    </Text>
                    <Text type="supporting" color="secondary">
                      {nameOf(p.leadId) ?? t("noLead")}
                    </Text>
                  </HStack>
                </VStack>
              </ClickableCard>
            </div>
          ))}
      </Grid>
    </VStack>
  );
}
