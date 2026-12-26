"use client";

import { CheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";

import { buildGraphHref } from "@/app/(app)/knowledge/graph-href";
import { KINDS } from "@/components/shared/knowledge/kinds";
import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { LINK_TARGET_KINDS, type LinkTargetKind } from "@/modules/knowledge/types";

const t = messages.Knowledge;

/** Какие узлы видны. Можно включить несколько видов, выбор хранится в адресе. */
export function GraphKindFilter({ kinds }: { kinds: LinkTargetKind[] }) {
  const router = useRouter();
  // Кнопка откликается сразу, не дожидаясь сервера: два быстрых нажатия не затрут друг друга.
  const [selected, setSelected] = useOptimistic(kinds);

  function toggle(kind: LinkTargetKind) {
    const next = selected.includes(kind)
      ? selected.filter((other) => other !== kind)
      : [...selected, kind];
    startTransition(() => {
      setSelected(next);
      router.push(buildGraphHref(next), { scroll: false });
    });
  }

  return (
    <div role="group" aria-label={t.graph.filterLabel} className="flex flex-wrap gap-2">
      {LINK_TARGET_KINDS.map((kind) => {
        const pressed = selected.includes(kind);
        const { icon: Icon } = KINDS[kind];
        return (
          <Button
            key={kind}
            type="button"
            size="sm"
            variant={pressed ? "secondary" : "outline"}
            aria-pressed={pressed}
            onClick={() => toggle(kind)}
          >
            <Icon aria-hidden data-icon="inline-start" />
            {t.links.kindGroups[kind]}
            {pressed && <CheckIcon aria-hidden data-icon="inline-end" />}
          </Button>
        );
      })}
    </div>
  );
}
