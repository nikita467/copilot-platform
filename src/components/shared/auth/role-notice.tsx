import { EyeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

type RoleNoticeProps = {
  /** Своё объяснение. Без имён и без подсказки, какой роли это можно. */
  text?: string;
  className?: string;
};

/** Почему на экране нет кнопок. Стоит там же, где они были бы, поэтому читается по порядку. */
export function RoleNotice({ text = messages.Auth.readOnly, className }: RoleNoticeProps) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-foreground",
        className,
      )}
    >
      <EyeIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}
