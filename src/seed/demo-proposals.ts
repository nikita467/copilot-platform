import type { NewProposalRow } from "@/modules/proposals/schema";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Демо-предложение ассистента, которое ждёт решения. Текст — тот же, что соберёт сам ассистент
 * на вопрос «Кто перегружен?»: за этим следит assistant.db.test.ts.
 */
export const DEMO_PROPOSALS: (NewProposalRow & { id: string })[] = [
  {
    id: "e0000000-0000-4000-8000-000000000001",
    actionType: "reassign_task",
    taskId: demoTaskId(5),
    agentId: AGENT_IDS.planner,
    payload: { fromMemberId: MEMBER_IDS.artem, toMemberId: MEMBER_IDS.nikita },
    title: "Переназначить «Тёмная тема»: Артём → Никита",
    reason:
      "Артём: 127% → 87%. Никита: 40% → 80%. Задача ещё не начата, её приоритет — самый низкий из подходящих.",
  },
];
