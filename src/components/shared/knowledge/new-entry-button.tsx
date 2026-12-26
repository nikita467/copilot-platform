"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { createEntryAction } from "@/app/(app)/knowledge/actions";
import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import messages from "@/messages/ru.json";

const t = messages.Knowledge;

const EMPTY_FORM = initialEntryFormState({});

/** «Новая запись». После создания открывает страницу записи: там добавляют связи. */
export function NewEntryButton() {
  const router = useRouter();
  const openEntry = useCallback((id: string) => router.push(`/knowledge/${id}`), [router]);

  return (
    <EntrySheet
      label={t.newEntry}
      icon={PlusIcon}
      title={t.form.createTitle}
      description={t.form.createDescription}
      action={createEntryAction}
      initialState={EMPTY_FORM}
      submitLabel={t.form.createSubmit}
      onSaved={openEntry}
    />
  );
}
