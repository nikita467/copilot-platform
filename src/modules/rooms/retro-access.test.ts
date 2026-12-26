import { describe, expect, it } from "vitest";

import type { AppRole } from "@/modules/users/schema";

import { checkRetroCardAccess, toRetroCardView } from "@/modules/rooms/retro-access";

const open = { status: "open", facilitatorId: "nikita" } as const;
const closed = { status: "closed", facilitatorId: "nikita" } as const;
const participants = ["nikita", "alina", "artem"];
const alinasCard = { authorId: "alina" };

describe("checkRetroCardAccess", () => {
  it("автор правит и удаляет свою карточку", () => {
    expect(checkRetroCardAccess(open, participants, alinasCard, "alina", "edit")).toBe("ok");
    expect(checkRetroCardAccess(open, participants, alinasCard, "alina", "delete")).toBe("ok");
  });

  it("ведущий чужую карточку удаляет, но не правит", () => {
    expect(checkRetroCardAccess(open, participants, alinasCard, "nikita", "delete")).toBe("ok");
    expect(checkRetroCardAccess(open, participants, alinasCard, "nikita", "edit")).toBe(
      "forbidden",
    );
  });

  it("другой участник чужую карточку не трогает", () => {
    for (const action of ["edit", "delete"] as const) {
      expect(checkRetroCardAccess(open, participants, alinasCard, "artem", action)).toBe(
        "forbidden",
      );
    }
  });

  it("автор, которого убрали из участников, свою карточку больше не меняет", () => {
    expect(checkRetroCardAccess(open, ["nikita"], alinasCard, "alina", "edit")).toBe("forbidden");
  });

  it("закрытая комната: никто ничего не меняет, даже автор и ведущий", () => {
    for (const member of ["alina", "nikita"]) {
      for (const action of ["edit", "delete"] as const) {
        expect(checkRetroCardAccess(closed, participants, alinasCard, member, action)).toBe(
          "closed",
        );
      }
    }
  });
});

describe("toRetroCardView", () => {
  const as = (memberId: string, role: AppRole = "member") => ({ memberId, role });
  const row = {
    id: "card-1",
    roomId: "room-1",
    authorId: "alina",
    authorName: "Алина",
    column: "went_well",
    text: "Быстро починили оплату",
    createdAt: new Date("2026-12-18T10:00:00.000Z"),
    updatedAt: new Date("2026-12-18T10:00:00.000Z"),
    deletedAt: null,
  } as const;

  it("наблюдателю — никаких кнопок, даже у своей карточки", () => {
    expect(toRetroCardView(row, open, participants, as("alina", "viewer")).can).toEqual({
      edit: false,
      delete: false,
    });
  });

  it("флаги кнопок зависят от того, кто смотрит", () => {
    expect(toRetroCardView(row, open, participants, as("alina"))).toEqual({
      id: "card-1",
      column: "went_well",
      text: "Быстро починили оплату",
      author: { id: "alina", name: "Алина" },
      createdAt: "2026-12-18T10:00:00.000Z",
      can: { edit: true, delete: true },
      outcomes: [],
    });
    expect(toRetroCardView(row, open, participants, as("nikita")).can).toEqual({
      edit: false,
      delete: true,
    });
    expect(toRetroCardView(row, closed, participants, as("alina")).can).toEqual({
      edit: false,
      delete: false,
    });
  });
});
