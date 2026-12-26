import { SearchXIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Knowledge;

/** «Запись не найдена»: неверная ссылка или запись удалили. */
export default function KnowledgeEntryNotFound() {
  return (
    <div className="flex flex-col items-center gap-4">
      <EmptyState icon={SearchXIcon} title={t.notFoundTitle} description={t.notFoundDescription} />
      <Link href="/knowledge" className={buttonVariants({ variant: "outline" })}>
        {t.backToList}
      </Link>
    </div>
  );
}
