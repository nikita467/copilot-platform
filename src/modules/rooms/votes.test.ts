import { describe, expect, it } from "vitest";

import type { VoteHours } from "@/modules/rooms/types";
import { buildAgendaVotes, summarizeVotes } from "@/modules/rooms/votes";

describe("summarizeVotes", () => {
  it("голосов нет — итога нет", () => {
    expect(summarizeVotes([])).toBeNull();
  });

  it("один голос: среднее равно ему, разброс ноль", () => {
    expect(summarizeVotes([8])).toEqual({ count: 1, average: 8, min: 8, max: 8, spread: 0 });
  });

  it("разные голоса: среднее, минимум, максимум и разброс", () => {
    expect(summarizeVotes([8, 8, 16, 8])).toEqual({
      count: 4,
      average: 10,
      min: 8,
      max: 16,
      spread: 8,
    });
  });

  it("среднее округляется до 0,1", () => {
    // 1 + 2 + 2 = 5, 5 / 3 = 1,666…
    expect(summarizeVotes([1, 2, 2])?.average).toBe(1.7);
    // 1 + 1 + 2 = 4, 4 / 3 = 1,333…
    expect(summarizeVotes([1, 1, 2])?.average).toBe(1.3);
  });

  it("порядок голосов не важен", () => {
    expect(summarizeVotes([40, 1, 4])).toEqual(summarizeVotes([1, 4, 40]));
  });
});

describe("buildAgendaVotes: кто что видит", () => {
  const votes: { memberId: string; hours: VoteHours }[] = [
    { memberId: "alina", hours: 16 },
    { memberId: "artem", hours: 24 },
  ];

  it("не голосовал — видит, кто проголосовал, но не значения и не итог", () => {
    expect(buildAgendaVotes(votes, "nikita", false)).toEqual({
      voterIds: ["alina", "artem"],
      myVote: null,
      summary: null,
      revealed: [],
    });
  });

  it("проголосовал сам — видит свой голос, чужие значения и итог", () => {
    const result = buildAgendaVotes(votes, "artem", false);
    expect(result.myVote).toBe(24);
    expect(result.summary).toEqual({ count: 2, average: 20, min: 16, max: 24, spread: 8 });
    expect(result.revealed).toEqual(votes);
  });

  it("в закрытой комнате итог видят все, даже кто не голосовал", () => {
    const result = buildAgendaVotes(votes, "nikita", true);
    expect(result.myVote).toBeNull();
    expect(result.summary?.average).toBe(20);
    expect(result.revealed).toHaveLength(2);
  });

  it("голосов нет — пусто и после закрытия", () => {
    expect(buildAgendaVotes([], "nikita", true)).toEqual({
      voterIds: [],
      myVote: null,
      summary: null,
      revealed: [],
    });
  });
});
