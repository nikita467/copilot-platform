"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { createSprintAction } from "@/app/(app)/sprints/actions";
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

const t = messages.Sprints;

const EMPTY_FORM = initialSprintFormState();

/** «Создать спринт»: панель с формой. Создан — сразу открываем его, чтобы добавить задачи. */
export function NewSprintButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const handleSaved = useCallback(
    ({ id }: { id: string }) => {
      setOpen(false);
      router.push(`/sprints/${id}`);
    },
    [router],
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button type="button" />}>
        <PlusIcon aria-hidden data-icon="inline-start" />
        {t.newSprint}
      </SheetTrigger>
      <SheetContent closeLabel={t.form.close} className="gap-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>{t.form.createTitle}</SheetTitle>
          <SheetDescription>{t.form.createDescription}</SheetDescription>
        </SheetHeader>
        <SprintForm
          action={createSprintAction}
          initialState={EMPTY_FORM}
          submitLabel={t.form.create}
          submittingLabel={t.form.creating}
          onSaved={handleSaved}
        />
      </SheetContent>
    </Sheet>
  );
}
