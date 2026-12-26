import { SearchXIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Team;

/** «Участник не найден»: неверная ссылка или участника удалили. */
export default function MemberNotFound() {
  return (
    <div className="flex flex-col items-center gap-4">
      <EmptyState icon={SearchXIcon} title={t.notFoundTitle} description={t.notFoundDescription} />
      <Link href="/team" className={buttonVariants({ variant: "outline" })}>
        {t.backToTeam}
      </Link>
    </div>
  );
}
