"use client";

import type { LucideIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { EntryForm, type EntryFormProps } from "@/components/shared/knowledge/entry-form";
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

type EntrySheetProps = EntryFormProps & {
  label: string;
  icon: LucideIcon;
  title: string;
  description: string;
  onOpen?: () => void;
  /** id текста, к которому относится кнопка: скринридер прочитает его вместе с подписью. */
  describedBy?: string;
  size?: "default" | "sm";
};

/** Кнопка и боковая панель с формой записи. После сохранения панель закрывается сама. */
export function EntrySheet({
  label,
  icon: Icon,
  title,
  description,
  onOpen,
  onSaved,
  describedBy,
  size = "default",
  ...form
}: EntrySheetProps) {
  const [open, setOpen] = useState(false);

  const handleSaved = useCallback(
    (id: string) => {
      setOpen(false);
      onSaved(id);
    },
    [onSaved],
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) onOpen?.();
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={
          <Button type="button" variant="outline" size={size} aria-describedby={describedBy} />
        }
      >
        <Icon aria-hidden data-icon="inline-start" />
        {label}
      </SheetTrigger>
      <SheetContent
        closeLabel={messages.Knowledge.form.close}
        className="gap-0 data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="pr-12">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <EntryForm {...form} onSaved={handleSaved} />
      </SheetContent>
    </Sheet>
  );
}
