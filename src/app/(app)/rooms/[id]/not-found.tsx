import { SearchXIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Rooms.room;

/** «Комната не найдена»: неверная ссылка или комнату удалили. Отдаётся с кодом 404. */
export default function RoomNotFound() {
  return (
    <div className="flex flex-col items-center gap-4">
      <EmptyState icon={SearchXIcon} title={t.notFoundTitle} description={t.notFoundDescription} />
      <Link href="/rooms" className={buttonVariants({ variant: "outline" })}>
        {t.backToList}
      </Link>
    </div>
  );
}
