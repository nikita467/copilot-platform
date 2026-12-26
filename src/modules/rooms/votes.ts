import type { AgendaVotes, VoteHours, VoteSummary } from "@/modules/rooms/types";

// Подсчёт голосов. Чистые функции: без базы, их легко проверить тестами.

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

/** Среднее и разброс. null — голосов нет. */
export function summarizeVotes(hours: readonly number[]): VoteSummary | null {
  if (hours.length === 0) return null;
  const min = Math.min(...hours);
  const max = Math.max(...hours);
  const sum = hours.reduce((total, value) => total + value, 0);
  return {
    count: hours.length,
    average: roundToTenth(sum / hours.length),
    min,
    max,
    spread: max - min,
  };
}

type Vote = { memberId: string; hours: VoteHours };

/**
 * Голоса пункта глазами `viewerId`. Кто проголосовал, видно всем, а значения и итог —
 * только тому, кто уже проголосовал сам: так первые оценки не влияют на остальных.
 * В закрытой комнате голосовать уже нельзя, поэтому там итог видят все.
 */
export function buildAgendaVotes(
  votes: readonly Vote[],
  viewerId: string,
  roomClosed: boolean,
): AgendaVotes {
  const myVote = votes.find((vote) => vote.memberId === viewerId)?.hours ?? null;
  const visible = roomClosed || myVote !== null;
  return {
    voterIds: votes.map((vote) => vote.memberId),
    myVote,
    summary: visible ? summarizeVotes(votes.map((vote) => vote.hours)) : null,
    revealed: visible ? votes.map(({ memberId, hours }) => ({ memberId, hours })) : [],
  };
}
