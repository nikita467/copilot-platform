import type {
  NewRoomAgendaItemRow,
  NewRoomParticipantRow,
  NewRoomRetroCardRow,
  NewRoomRow,
  NewRoomVoteRow,
} from "@/modules/rooms/schema";
import type { RetroColumn, VoteHours } from "@/modules/rooms/types";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Демо-комната «Планирование релиза 2.0». В повестке три задачи из бэклога, и на них видны
 * все состояния: по первой проголосовали все и решение принято, по второй — только часть
 * (Никита ещё нет, поэтому итог ему пока не виден), по третьей голосов нет.
 *
 * Демо-ретро «Ретро спринта 24»: ведёт Никита, карточки от разных людей во всех трёх колонках.
 * Никита правит только свои карточки, а удалять может любые — он ведущий.
 */

const room = (n: number) => `a4000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const participant = (n: number) => `a5000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (n: number) => `a6000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const vote = (n: number) => `a7000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const card = (n: number) => `a8000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const HOUR_MS = 60 * 60 * 1000;

export const ROOM_IDS = { release: room(1), retro: room(2) } as const;

const RETRO_PARTICIPANTS = [
  MEMBER_IDS.nikita,
  MEMBER_IDS.alina,
  MEMBER_IDS.maria,
  MEMBER_IDS.denis,
];

const RETRO_CARDS: { authorId: string; column: RetroColumn; text: string }[] = [
  {
    authorId: MEMBER_IDS.alina,
    column: "went_well",
    text: "Быстро починили оплату после жалоб из поддержки.",
  },
  {
    authorId: MEMBER_IDS.nikita,
    column: "went_well",
    text: "Груминг до планирования сэкономил час на самом планировании.",
  },
  {
    authorId: MEMBER_IDS.denis,
    column: "went_wrong",
    text: "Макеты онбординга пришли в середине спринта.",
  },
  {
    authorId: MEMBER_IDS.maria,
    column: "went_wrong",
    text: "Тесты на тёмную тему падали из-за случайных данных.",
  },
  {
    authorId: MEMBER_IDS.maria,
    column: "try_next",
    text: "Фиксировать данные в тестах, а не брать случайные.",
  },
];

export const AGENDA_IDS = {
  onboarding: item(1),
  darkTheme: item(2),
  survey: item(3),
} as const;

const PARTICIPANTS = [MEMBER_IDS.nikita, MEMBER_IDS.alina, MEMBER_IDS.artem, MEMBER_IDS.denis];

const VOTES: { itemId: string; memberId: string; hours: VoteHours }[] = [
  { itemId: AGENDA_IDS.onboarding, memberId: MEMBER_IDS.nikita, hours: 8 },
  { itemId: AGENDA_IDS.onboarding, memberId: MEMBER_IDS.alina, hours: 8 },
  { itemId: AGENDA_IDS.onboarding, memberId: MEMBER_IDS.artem, hours: 16 },
  { itemId: AGENDA_IDS.onboarding, memberId: MEMBER_IDS.denis, hours: 8 },
  { itemId: AGENDA_IDS.darkTheme, memberId: MEMBER_IDS.alina, hours: 16 },
  { itemId: AGENDA_IDS.darkTheme, memberId: MEMBER_IDS.artem, hours: 24 },
];

export type DemoRoomRows = {
  rooms: NewRoomRow[];
  participants: NewRoomParticipantRow[];
  agendaItems: NewRoomAgendaItemRow[];
  votes: NewRoomVoteRow[];
  retroCards: NewRoomRetroCardRow[];
};

/** Строки демо-комнаты: время отсчитывается от `now`. */
export function buildRoomRows(now: Date): DemoRoomRows {
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * HOUR_MS);
  const createdAt = hoursAgo(3);
  const at = { createdAt, updatedAt: createdAt };
  // Ретро было вчера: в списке комнат оно ниже планирования.
  const retroAt = { createdAt: hoursAgo(26), updatedAt: hoursAgo(26) };

  return {
    rooms: [
      {
        id: ROOM_IDS.release,
        type: "planning",
        title: "Планирование релиза 2.0",
        status: "open",
        facilitatorId: MEMBER_IDS.nikita,
        ...at,
      },
      {
        id: ROOM_IDS.retro,
        type: "retro",
        title: "Ретро спринта 24",
        status: "open",
        facilitatorId: MEMBER_IDS.nikita,
        ...retroAt,
      },
    ],
    participants: [
      ...PARTICIPANTS.map((memberId, index) => ({
        id: participant(index + 1),
        roomId: ROOM_IDS.release,
        memberId,
        ...at,
      })),
      ...RETRO_PARTICIPANTS.map((memberId, index) => ({
        id: participant(PARTICIPANTS.length + index + 1),
        roomId: ROOM_IDS.retro,
        memberId,
        ...retroAt,
      })),
    ],
    retroCards: RETRO_CARDS.map((row, index) => {
      // Карточки появлялись по одной, с разницей в минуту.
      const cardAt = new Date(retroAt.createdAt.getTime() + (index + 1) * 60_000);
      return {
        id: card(index + 1),
        roomId: ROOM_IDS.retro,
        ...row,
        createdAt: cardAt,
        updatedAt: cardAt,
      };
    }),
    agendaItems: [
      {
        id: AGENDA_IDS.onboarding,
        roomId: ROOM_IDS.release,
        taskId: demoTaskId(3),
        position: 1,
        decision:
          "Берём в релиз 2.0. Артём ставил 16 ч из-за анимаций: их делаем во второй итерации.",
        decisionHours: 10,
        decidedAt: hoursAgo(1),
        decidedById: MEMBER_IDS.nikita,
        ...at,
      },
      {
        id: AGENDA_IDS.darkTheme,
        roomId: ROOM_IDS.release,
        taskId: demoTaskId(5),
        position: 2,
        ...at,
      },
      {
        id: AGENDA_IDS.survey,
        roomId: ROOM_IDS.release,
        taskId: demoTaskId(7),
        position: 3,
        ...at,
      },
    ],
    votes: VOTES.map(({ itemId, memberId, hours }, index) => ({
      id: vote(index + 1),
      agendaItemId: itemId,
      memberId,
      hours,
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    })),
  };
}
