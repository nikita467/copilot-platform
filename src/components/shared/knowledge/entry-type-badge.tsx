import {
  FileSearchIcon,
  FlaskConicalIcon,
  GavelIcon,
  HandshakeIcon,
  type LucideIcon,
  TrendingUpIcon,
} from "lucide-react";

import messages from "@/messages/ru.json";
import type { KnowledgeEntryType } from "@/modules/knowledge/types";

export const ENTRY_TYPE_ICONS: Record<KnowledgeEntryType, LucideIcon> = {
  decision: GavelIcon,
  research: FlaskConicalIcon,
  metric: TrendingUpIcon,
  agreement: HandshakeIcon,
  case: FileSearchIcon,
};

/** Тип записи: иконка и текст. Цвет нейтральный: тип не говорит о риске или срочности. */
export function EntryTypeBadge({ type }: { type: KnowledgeEntryType }) {
  const Icon = ENTRY_TYPE_ICONS[type];
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2 text-xs font-medium whitespace-nowrap text-foreground">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {messages.Knowledge.types[type]}
    </span>
  );
}
