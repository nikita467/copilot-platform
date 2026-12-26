import messages from "@/messages/ru.json";
import type { KnowledgeLink } from "@/modules/knowledge/types";

/** Подпись связи со стороны открытой записи: «Основано на» или «Стало основой для». */
export function getLinkLabel({ type, direction }: Pick<KnowledgeLink, "type" | "direction">) {
  return messages.Knowledge.links.types[type][direction];
}

/** Связи по подписям. Порядок групп и связей внутри — как в исходном списке. */
export function groupLinks(links: KnowledgeLink[]): { label: string; links: KnowledgeLink[] }[] {
  const groups = new Map<string, KnowledgeLink[]>();
  for (const link of links) {
    const label = getLinkLabel(link);
    groups.set(label, [...(groups.get(label) ?? []), link]);
  }
  return [...groups].map(([label, items]) => ({ label, links: items }));
}
