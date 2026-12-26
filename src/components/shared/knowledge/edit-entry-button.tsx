"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { updateEntryAction } from "@/app/(app)/knowledge/actions";
import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import messages from "@/messages/ru.json";
import type { KnowledgeEntryCard } from "@/modules/knowledge/types";

const t = messages.Knowledge.form;

type EditEntryButtonProps = { entry: Pick<KnowledgeEntryCard, "id" | "title" | "type" | "body"> };

/** «Редактировать»: та же форма с текущими полями. После сохранения рядом появляется подтверждение. */
export function EditEntryButton({ entry }: EditEntryButtonProps) {
  const [saved, setSaved] = useState(false);
  const handleSaved = useCallback(() => setSaved(true), []);
  const { id, title, type, body } = entry;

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
        description={t.editDescription}
        action={updateEntryAction.bind(null, id)}
        initialState={initialEntryFormState({ title, type, body })}
        submitLabel={t.editSubmit}
        onOpen={() => setSaved(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}
