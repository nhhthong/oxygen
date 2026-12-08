"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CreateProjectRequest, ProjectVisibility } from "@oxygen-pm/shared";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { ApiError } from "@/api/client";
import { useCreateProject } from "@/api/projects";
import { suggestKey } from "./suggestKey";

const error = (message: string) => ({ type: "error" as const, message });

/** "New project": name, key (suggested from the name until edited), visibility, and description. */
export function NewProjectDialog({
  ws,
  isOpen,
  onOpenChange,
}: {
  ws: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Projects.create");
  const tProjects = useTranslations("Projects");
  const create = useCreateProject(ws);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [visibility, setVisibility] = useState<ProjectVisibility>("workspace");
  const [description, setDescription] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const parsed = CreateProjectRequest.safeParse({
    name,
    key,
    visibility,
    description,
  });
  const invalid = new Set(
    parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]),
  );
  const taken =
    create.error instanceof ApiError &&
    create.error.status === 409 &&
    create.variables?.key === key;

  const close = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      setName("");
      setKey("");
      setKeyEdited(false);
      setVisibility("workspace");
      setDescription("");
      setShowErrors(false);
      create.reset();
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (parsed.success)
      create.mutate(parsed.data, { onSuccess: () => close(false) });
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} purpose="form" width={480}>
      <DialogHeader title={t("dialogTitle")} onOpenChange={close} />
      <form onSubmit={submit} noValidate>
        <VStack gap={4} padding={4}>
          {create.isError && !taken && (
            <Banner status="error" title={t("errors.failed")} />
          )}
          <TextInput
            label={t("fields.name")}
            isRequired
            hasAutoFocus
            value={name}
            onChange={(value) => {
              setName(value);
              if (!keyEdited) setKey(suggestKey(value));
            }}
            status={
              showErrors && invalid.has("name")
                ? error(t("errors.name"))
                : undefined
            }
          />
          <TextInput
            label={t("fields.key")}
            description={t("fields.keyHint")}
            isRequired
            value={key}
            onChange={(value) => {
              setKey(value.toUpperCase());
              setKeyEdited(true);
            }}
            status={
              taken
                ? error(t("errors.keyTaken", { key }))
                : showErrors && invalid.has("key")
                  ? error(t("errors.key"))
                  : undefined
            }
          />
          <Selector
            label={t("fields.visibility")}
            description={t("fields.visibilityHint")}
            options={ProjectVisibility.options.map((v) => ({
              value: v,
              label: tProjects(`visibility.${v}`),
            }))}
            value={visibility}
            onChange={(value) => value && setVisibility(value as ProjectVisibility)}
          />
          <TextArea
            label={t("fields.description")}
            isOptional
            value={description}
            onChange={setDescription}
            rows={3}
          />
          <HStack gap={2} hAlign="end">
            <Button
              label={t("cancel")}
              variant="ghost"
              onClick={() => close(false)}
            />
            <Button
              label={t("create")}
              variant="primary"
              type="submit"
              isLoading={create.isPending}
            />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
