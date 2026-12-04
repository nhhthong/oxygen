"use client";

import { use, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ProjectStatus } from "@oxygen-pm/shared";
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  VStack,
} from "@astryxdesign/core/Layout";
import { Button } from "@astryxdesign/core/Button";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Center } from "@astryxdesign/core/Center";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useProjects } from "@/api/projects";
import { useMembers } from "@/api/members";
import { ProjectsTable } from "@/components/projects/ProjectsTable";
import { ProjectsGrid } from "@/components/projects/ProjectsGrid";
import {
  ProjectsToolbar,
  type ProjectsView,
} from "@/components/projects/ProjectsToolbar";
import { NewProjectDialog } from "@/components/projects/NewProjectDialog";

/** Projects as a table or, with `?view=grid`, as cards; `?status=` filters by status. */
export default function ProjectsPage({
  params,
}: {
  params: Promise<{ ws: string }>;
}) {
  const { ws } = use(params);
  const t = useTranslations("Projects");
  const projects = useProjects(ws);
  const members = useMembers(ws);
  const [isCreating, setIsCreating] = useState(false);
  const searchParams = useSearchParams();
  const view: ProjectsView =
    searchParams.get("view") === "grid" ? "grid" : "table";
  const parsedStatus = ProjectStatus.safeParse(searchParams.get("status"));
  const status = parsedStatus.success ? parsedStatus.data : null;
  // Native replaceState: Next syncs useSearchParams to it without a server round trip (see N-3).
  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    const query = next.toString();
    window.history.replaceState(
      null,
      "",
      query ? `/${ws}/projects?${query}` : `/${ws}/projects`,
    );
  };
  const shown = projects.data?.projects.filter(
    (p) => !status || p.status === status,
  );

  let content;
  if (projects.isError || members.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t("loadFailed")}</Text>
      </Center>
    );
  } else if (!projects.data || !shown || !members.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t("loading")} />
      </Center>
    );
  } else if (shown.length === 0) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body" color="secondary">
          {t("noMatch")}
        </Text>
      </Center>
    );
  } else if (view === "grid") {
    content = (
      <ProjectsGrid ws={ws} projects={shown} members={members.data.members} />
    );
  } else {
    content = (
      <ProjectsTable ws={ws} projects={shown} members={members.data.members} />
    );
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="start">
              <VStack gap={1}>
                <Heading level={1}>{t("title")}</Heading>
                {projects.data && shown && (
                  <Text type="supporting" color="secondary">
                    {shown.length === projects.data.projects.length
                      ? t("count", { count: shown.length })
                      : t("countFiltered", {
                          shown: shown.length,
                          count: projects.data.projects.length,
                        })}
                  </Text>
                )}
              </VStack>
              <Button
                label={t("create.newProject")}
                variant="primary"
                onClick={() => setIsCreating(true)}
              />
              <NewProjectDialog
                ws={ws}
                isOpen={isCreating}
                onOpenChange={setIsCreating}
              />
            </HStack>
            <ProjectsToolbar
              view={view}
              status={status}
              onViewChange={(next) =>
                setParam("view", next === "grid" ? "grid" : null)
              }
              onStatusChange={(next) => setParam("status", next)}
            />
          </VStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={0}>{content}</LayoutContent>}
    />
  );
}
