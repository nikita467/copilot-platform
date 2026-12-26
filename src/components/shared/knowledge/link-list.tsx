import { XIcon } from "lucide-react";
import Link from "next/link";

import { getObjectHref, KINDS } from "@/components/shared/knowledge/kinds";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { groupLinks } from "@/modules/knowledge/link-groups";
import type { KnowledgeLink } from "@/modules/knowledge/types";

const t = messages.Knowledge.links;

type LinkListProps = {
  links: KnowledgeLink[];
  /** Нет — связи можно только смотреть. */
  onRemove?: (linkId: string) => void;
  /** Идёт сохранение: кнопки не срабатывают, но фокус с них не пропадает. */
  busy: boolean;
};

/** Связи, сгруппированные по подписи: «Основано на», «Влияет на»… */
export function LinkList({ links, onRemove, busy }: LinkListProps) {
  return (
    <div className="flex flex-col gap-4">
      {groupLinks(links).map((group) => (
        <div key={group.label} className="flex flex-col gap-2">
          <h3 className="font-medium text-muted-foreground">{group.label}</h3>
          <ul aria-label={group.label} className="flex flex-col divide-y rounded-lg border">
            {group.links.map(({ id, object }) => {
              const { icon: Icon } = KINDS[object.kind];
              return (
                <li key={id} className="flex items-center gap-3 px-3 py-2">
                  <Icon aria-hidden className="size-4 shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                    <Link
                      href={getObjectHref(object)}
                      className="min-w-0 rounded-sm font-medium break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {object.title}
                    </Link>
                    <span className="text-muted-foreground">{t.kinds[object.kind]}</span>
                  </div>
                  {onRemove && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={fillTemplate(t.remove, {
                        label: group.label,
                        title: object.title,
                      })}
                      aria-disabled={busy}
                      onClick={() => onRemove(id)}
                    >
                      <XIcon aria-hidden />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
