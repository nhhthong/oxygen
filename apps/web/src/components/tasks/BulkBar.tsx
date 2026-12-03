"use client";

import { useTranslations } from "next-intl";
import type { TaskStatus, WorkspaceMember } from "@oxygen-pm/shared";
import {
  TableSelectionToolbar,
  type TableSelectionState,
} from "@astryxdesign/core/Table";
import { HStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";

export type BulkChange = { statusId: string } | { assigneeId: string | null };

// Sticks to the top of the scrolling table so it shows wherever the row was ticked.
const stickyStyle = { position: "sticky", top: 0, zIndex: 2 } as const;

/** Bulk actions over the selected rows: pick a status or an assignee to apply it to all of them. */
export function BulkBar({
  selection,
  statuses,
  members,
  isPending,
  onApply,
}: {
  selection: TableSelectionState;
  statuses: TaskStatus[];
  members: WorkspaceMember[];
  isPending: boolean;
  onApply: (change: BulkChange) => void;
}) {
  const t = useTranslations("Tasks.bulk");
  const tTasks = useTranslations("Tasks");
  return (
    <div style={stickyStyle}>
      <TableSelectionToolbar
        variant="section"
        dividers={["bottom"]}
        selection={selection}
        label={t("label")}
        renderSelectionLabel={(count) => t("selected", { count })}
        clearLabel={t("clear")}
        startContent={
          <HStack gap={2}>
            <Selector
              label={t("setStatus")}
              isLabelHidden
              placeholder={t("setStatus")}
              size="sm"
              isDisabled={isPending}
              options={statuses.map((s) => ({ value: s.id, label: s.name }))}
              onChange={(statusId) => statusId && onApply({ statusId })}
            />
            <Selector
              label={t("setAssignee")}
              isLabelHidden
              placeholder={t("setAssignee")}
              size="sm"
              isDisabled={isPending}
              options={[
                ...members.map((m) => ({ value: m.id, label: m.name })),
                { value: "none", label: tTasks("unassigned") },
              ]}
              onChange={(id) =>
                id && onApply({ assigneeId: id === "none" ? null : id })
              }
            />
          </HStack>
        }
      />
    </div>
  );
}
