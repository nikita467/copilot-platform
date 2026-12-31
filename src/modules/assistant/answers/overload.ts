import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import { suggestReassignments, type Reassignment } from "@/modules/assistant/suggest-reassignment";
import type { AssistantAnswer, AssistantSuggestion } from "@/modules/assistant/types";
import type { BacklogItem } from "@/modules/tasks/types";
import { isOverloaded } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

const t = messages.Assistant.overload;

/** Предложение передать задачу. Текст один и тот же, кто бы его ни собрал. */
export function toReassignSuggestion({ task, from, to }: Reassignment): AssistantSuggestion {
  return {
    kind: "reassign_task",
    title: fillTemplate(t.reassign, { task: task.title, from: from.name, to: to.name }),
    reason: fillTemplate(t.reason, {
      from: from.name,
      fromBefore: from.before,
      fromAfter: from.after,
      to: to.name,
      toBefore: to.before,
      toAfter: to.after,
    }),
    task,
    fromMemberId: from.id,
    toMemberId: to.id,
  };
}

/** «Кто перегружен?» — люди с нагрузкой выше 100% и предложения, что с них снять. */
export function answerOverload(load: MemberLoad[], backlog: BacklogItem[]): AssistantAnswer {
  const overloaded = load.filter(isOverloaded).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
  if (overloaded.length === 0) {
    return { mode: "demo", summary: t.none, sections: [], suggestions: [] };
  }

  const suggestions = suggestReassignments(load, backlog).map(toReassignSuggestion);

  return {
    mode: "demo",
    summary: countLabel(overloaded.length, t.summary),
    sections: [
      {
        title: t.list,
        items: overloaded.map((member) => ({
          title: fillTemplate(t.member, { name: member.fullName, percent: member.percent ?? 0 }),
          detail: fillTemplate(t.detail, {
            busy: formatHours(member.busyHours),
            capacity: formatHours(member.capacityHours),
          }),
        })),
      },
    ],
    suggestions,
    note: suggestions.length === 0 ? t.noOption : undefined,
  };
}
