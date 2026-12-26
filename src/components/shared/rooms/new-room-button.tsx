"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import {
  createRoomAction,
  loadRoomFormOptionsAction,
  type RoomFormOptions,
} from "@/app/(app)/rooms/actions";
import { initialRoomFormState, type RoomFormState } from "@/app/(app)/rooms/form-state";
import { ErrorState } from "@/components/shared/error-state";
import { RoomForm } from "@/components/shared/rooms/room-form";
import { FormSkeleton } from "@/components/shared/skeletons";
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

const t = messages.Rooms;

const EMPTY_FORM = initialRoomFormState();

type Options =
  { status: "loading" } | { status: "error" } | { status: "ready"; options: RoomFormOptions };

/** «Создать комнату»: панель с формой. Команду для выбора участников грузим при открытии. */
export function NewRoomButton() {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Options>({ status: "loading" });
  const router = useRouter();

  async function loadOptions() {
    setOptions({ status: "loading" });
    try {
      setOptions({ status: "ready", options: await loadRoomFormOptionsAction() });
    } catch (error) {
      console.error(error);
      setOptions({ status: "error" });
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) void loadOptions();
  }

  // Комната создана — сразу открываем её: дальше ведущий наполняет повестку.
  const handleSaved = useCallback(
    ({ id }: NonNullable<RoomFormState["saved"]>) => {
      setOpen(false);
      router.push(`/rooms/${id}`);
    },
    [router],
  );

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger render={<Button type="button" />}>
        <PlusIcon aria-hidden data-icon="inline-start" />
        {t.newRoom}
      </SheetTrigger>
      <SheetContent closeLabel={t.form.close} className="gap-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>{t.form.title}</SheetTitle>
          <SheetDescription>{t.form.description}</SheetDescription>
        </SheetHeader>
        {options.status === "loading" && <FormSkeleton fields={3} className="px-4" />}
        {options.status === "error" && (
          <div className="px-4">
            <ErrorState
              title={t.form.loadErrorTitle}
              description={t.form.loadErrorDescription}
              onRetry={() => void loadOptions()}
            />
          </div>
        )}
        {options.status === "ready" && (
          <RoomForm
            {...options.options}
            action={createRoomAction}
            initialState={EMPTY_FORM}
            onSaved={handleSaved}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
