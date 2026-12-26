import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import {
  roomRetroCards,
  type NewRoomRetroCardRow,
  type RoomRetroCardRow,
} from "@/modules/rooms/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к карточкам доски ретро — только здесь. Удалённые карточки не возвращаются.

export type RetroCardWithAuthor = RoomRetroCardRow & { authorName: string };

/** Карточки комнаты по времени добавления, с именами авторов. */
export async function listRetroCards(roomId: string): Promise<RetroCardWithAuthor[]> {
  const rows = await getDb()
    .select({ card: roomRetroCards, authorName: teamMembers.fullName })
    .from(roomRetroCards)
    .innerJoin(teamMembers, eq(roomRetroCards.authorId, teamMembers.id))
    .where(and(eq(roomRetroCards.roomId, roomId), isNull(roomRetroCards.deletedAt)))
    .orderBy(asc(roomRetroCards.createdAt), asc(roomRetroCards.id));
  return rows.map(({ card, authorName }) => ({ ...card, authorName }));
}

/** В какой комнате карточка — чтобы сначала заблокировать комнату, а потом карточку. */
export async function findRetroCardRoomId(
  tx: DbTransaction,
  id: string,
): Promise<string | undefined> {
  const [row] = await tx
    .select({ roomId: roomRetroCards.roomId })
    .from(roomRetroCards)
    .where(and(eq(roomRetroCards.id, id), isNull(roomRetroCards.deletedAt)))
    .limit(1);
  return row?.roomId;
}

/** Карточка для изменения: строка блокируется, чтобы правка и удаление не столкнулись. */
export async function lockRetroCard(
  tx: DbTransaction,
  id: string,
): Promise<RoomRetroCardRow | undefined> {
  const [row] = await tx
    .select()
    .from(roomRetroCards)
    .where(and(eq(roomRetroCards.id, id), isNull(roomRetroCards.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

export async function insertRetroCard(
  tx: DbTransaction,
  row: Pick<NewRoomRetroCardRow, "roomId" | "authorId" | "column" | "text">,
): Promise<RoomRetroCardRow> {
  const [inserted] = await tx.insert(roomRetroCards).values(row).returning();
  return inserted;
}

export async function updateRetroCardText(
  tx: DbTransaction,
  id: string,
  text: string,
): Promise<void> {
  await tx.update(roomRetroCards).set({ text }).where(eq(roomRetroCards.id, id));
}

/** Мягкое удаление: карточка остаётся в базе с пометкой deleted_at. */
export async function markRetroCardDeleted(
  tx: DbTransaction,
  id: string,
  deletedAt: Date,
): Promise<void> {
  await tx.update(roomRetroCards).set({ deletedAt }).where(eq(roomRetroCards.id, id));
}
