import { SearchXIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.TaskCard;

/** «Задача не найдена»: неверная ссылка или задачу удалили. Отдаётся с кодом 404. */
export default function TaskNotFound() {
  return (
    <div className="flex flex-col items-center gap-4">
      <EmptyState icon={SearchXIcon} title={t.notFoundTitle} description={t.notFoundDescription} />
      <Link href="/tasks" className={buttonVariants({ variant: "outline" })}>
        {t.backToList}
      </Link>
    </div>
  );
}
