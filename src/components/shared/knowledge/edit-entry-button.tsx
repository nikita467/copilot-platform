"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { updateEntryAction } from "@/app/(app)/knowledge/actions";
import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import { toEntryFormValues } from "@/modules/knowledge/entry-form-schema";
import messages from "@/messages/ru.json";
import {
  CASE_TYPE,
  type EntryContent,
  type EntryReview,
  TEXT_ENTRY_TYPES,
} from "@/modules/knowledge/types";

const t = messages.Knowledge.form;

type EditEntryButtonProps = {
  entry: { id: string; title: string; review: EntryReview | null } & EntryContent;
};

/** «Редактировать»: та же форма с текущими полями. После сохранения рядом появляется подтверждение. */
export function EditEntryButton({ entry }: EditEntryButtonProps) {
  const [saved, setSaved] = useState(false);
  const handleSaved = useCallback(() => setSaved(true), []);
  const isCase = entry.type === CASE_TYPE;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="text-sm">
        {saved ? t.saved : ""}
      </p>
      <EntrySheet
        label={t.edit}
        icon={PencilIcon}
        title={t.editTitle}
        description={
          entry.review
            ? `${t.editDescription} ${messages.Knowledge.review.editHint}`
            : t.editDescription
        }
        action={updateEntryAction.bind(null, entry.id)}
        initialState={initialEntryFormState(toEntryFormValues(entry))}
        types={isCase ? [CASE_TYPE] : TEXT_ENTRY_TYPES}
        typeHint={isCase ? t.typeLocked.case : t.typeLocked.text}
        submitLabel={t.editSubmit}
        onOpen={() => setSaved(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}
