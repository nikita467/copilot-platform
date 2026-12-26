import { fillTemplate } from "@/lib/fill-template";
import { formatRice } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AssistantAnswer } from "@/modules/assistant/types";
import type { BacklogItem } from "@/modules/tasks/types";

const t = messages.Assistant.priorities;

/** «Что делать первым?» — те же задачи, что отмечены «Сделать первыми» в бэклоге. */
export function answerPriorities(backlog: BacklogItem[]): AssistantAnswer {
  const top = backlog.filter((item) => item.isTopPick);
  if (top.length === 0) {
    return { mode: "demo", summary: t.none, sections: [], suggestions: [] };
  }

  const items = top.map((item) => ({
    title: item.title,
    detail: fillTemplate(t.detail, {
      score: formatRice(item.rice.score),
      name: item.assigneeName ?? messages.Assistant.unassigned,
    }),
    task: { id: item.id, title: item.title },
  }));
  return {
    mode: "demo",
    summary: fillTemplate(t.summary, { task: top[0].title }),
    sections: [{ title: t.list, ordered: true, items }],
    suggestions: [],
  };
}
