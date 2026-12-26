import { fillTemplate } from "@/lib/fill-template";
import { EMPTY_VALUE, formatHours, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AgendaVotes, RoomMember } from "@/modules/rooms/types";

const t = messages.Rooms.room;

type VoteResultProps = {
  votes: AgendaVotes;
  participants: RoomMember[];
  /** Может ли смотрящий голосовать: от этого зависит подсказка, когда откроется итог. */
  canVote: boolean;
};

function hiddenReason({ votes, canVote }: Pick<VoteResultProps, "votes" | "canVote">): string {
  if (votes.voterIds.length === 0) return t.result.noVotes;
  return canVote && votes.myVote === null ? t.result.hiddenUntilVote : t.result.hiddenUntilClose;
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold">
        {value}
        {detail && <span className="ml-2 text-sm font-normal text-muted-foreground">{detail}</span>}
      </dd>
    </div>
  );
}

/**
 * Кто проголосовал и итог: среднее и разброс. Итог — в живой области (role="status"):
 * скринридер прочитает его, когда он откроется после голоса или обновится по «Обновить».
 */
export function VoteResult({ votes, participants, canVote }: VoteResultProps) {
  const nameOf = (id: string) => participants.find((member) => member.id === id)?.name;
  const voterNames = votes.voterIds.flatMap((id) => nameOf(id) ?? []);
  const { summary } = votes;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {voterNames.length === 0
          ? t.vote.nobody
          : fillTemplate(t.vote.voters, {
              count: voterNames.length,
              total: participants.length,
              names: voterNames.join(", "),
            })}
      </p>

      <div role="status" aria-atomic="true">
        {summary ? (
          <dl className="flex flex-wrap gap-x-8 gap-y-2">
            <Stat label={t.result.average} value={formatHours(summary.average)} />
            <Stat
              label={t.result.spread}
              value={formatHours(summary.spread)}
              detail={fillTemplate(t.result.range, {
                min: formatHours(summary.min),
                max: formatHours(summary.max),
              })}
            />
            <Stat label={t.result.count} value={formatNumber(summary.count)} />
          </dl>
        ) : (
          <p className="text-sm">{hiddenReason({ votes, canVote })}</p>
        )}
      </div>

      {votes.revealed.length > 0 && (
        <ul aria-label={t.result.byMember} className="flex flex-wrap gap-2">
          {votes.revealed.map(({ memberId, hours }) => (
            <li key={memberId} className="rounded-full bg-muted px-3 py-1 text-sm">
              {fillTemplate(t.result.memberVote, {
                name: nameOf(memberId) ?? EMPTY_VALUE,
                hours: formatHours(hours),
              })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
