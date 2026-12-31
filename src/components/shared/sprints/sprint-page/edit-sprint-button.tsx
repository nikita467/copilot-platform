"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { updateSprintAction } from "@/app/(app)/sprints/actions";
import { initialSprintFormState } from "@/app/(app)/sprints/form-state";
import { SprintForm } from "@/components/shared/sprints/sprint-form";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import messages from "@/messages/ru.json";
import type { SprintView } from "@/modules/sprints/types";

const t = messages.Sprints;

type EditSprintButtonProps = {
  sprint: Pick<SprintView, "id" | "title" | "goal" | "startDate" | "endDate">;
};

/** «Изменить»: та же форма, что и при создании. После сохранения рядом — «Изменения сохранены». */
export function EditSprintButton({ sprint }: EditSprintButtonProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSaved = useCallback(() => {
    setOpen(false);
    setSaved(true);
  }, []);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setSaved(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="text-sm text-muted-foreground">
        {saved ? t.sprint.saved : ""}
      </p>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetTrigger render={<Button type="button" variant="outline" />}>
          <PencilIcon aria-hidden data-icon="inline-start" />
          {t.sprint.edit}
        </SheetTrigger>
        <SheetContent closeLabel={t.form.close} className="gap-0 data-[side=right]:sm:max-w-md">
          <SheetHeader className="pr-12">
            <SheetTitle>{t.form.editTitle}</SheetTitle>
            <SheetDescription>{t.form.editDescription}</SheetDescription>
          </SheetHeader>
          <SprintForm
            action={updateSprintAction.bind(null, sprint.id)}
            initialState={initialSprintFormState({
              title: sprint.title,
              goal: sprint.goal ?? "",
              startDate: sprint.startDate,
              endDate: sprint.endDate,
            })}
            submitLabel={t.form.save}
            submittingLabel={t.form.saving}
            onSaved={handleSaved}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
