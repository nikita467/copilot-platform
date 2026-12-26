import type { TaskRef } from "@/modules/assistant/types";
import type { BacklogItem } from "@/modules/tasks/types";
import { getLoadPercent, isOverloaded } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

type LoadChange = { id: string; name: string; before: number; after: number };

export type Reassignment = { task: TaskRef; from: LoadChange; to: LoadChange };

/** Нагрузка человека, если добавить (или убрать) часы. */
function withHours(member: MemberLoad, hours: number): MemberLoad {
  const busyHours = member.busyHours + hours;
  return { ...member, busyHours, percent: getLoadPercent(busyHours, member.capacityHours) };
}

type Move = { task: BacklogItem; from: MemberLoad; to: MemberLoad };

/**
 * Что снять с перегруженного: незапущенную задачу с самым низким RICE, чтобы не сбивать важное.
 * Кому: у кого после передачи нагрузка наименьшая. Никто не должен остаться или стать перегружен.
 */
function findMove(donor: MemberLoad, team: MemberLoad[], backlog: BacklogItem[]): Move | null {
  // Бэклог идёт от высокого RICE к низкому, неоценённые — в конце; нам нужен обратный порядок.
  const ownTasks = backlog.filter((task) => task.assigneeId === donor.id).reverse();
  for (const task of ownTasks) {
    const hours = task.estimateHours;
    if (hours === null) continue;
    const from = withHours(donor, -hours);
    if (isOverloaded(from)) continue;

    const [to] = team
      .filter((member) => member.id !== donor.id && member.percent !== null)
      .map((member) => withHours(member, hours))
      .filter((member) => !isOverloaded(member))
      .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0));
    if (to) return { task, from, to };
  }
  return null;
}

const toChange = (before: MemberLoad, after: MemberLoad): LoadChange => ({
  id: before.id,
  name: before.fullName,
  before: before.percent ?? 0,
  after: after.percent ?? 0,
});

/**
 * По одному предложению на каждого перегруженного. Следующее считается с учётом предыдущих:
 * иначе двоим предложили бы отдать задачи одному и тому же человеку и перегрузили бы его.
 */
export function suggestReassignments(load: MemberLoad[], backlog: BacklogItem[]): Reassignment[] {
  let team = load;
  const result: Reassignment[] = [];
  for (const { id } of load.filter(isOverloaded)) {
    const donor = team.find((member) => member.id === id);
    const move = donor && findMove(donor, team, backlog);
    if (!move) continue;

    const { task, from, to } = move;
    const receiver = team.find((member) => member.id === to.id) ?? to;
    result.push({
      task: { id: task.id, title: task.title },
      from: toChange(donor, from),
      to: toChange(receiver, to),
    });
    team = team.map((member) => [from, to].find((changed) => changed.id === member.id) ?? member);
  }
  return result;
}
