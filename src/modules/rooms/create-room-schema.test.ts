import { describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import { MAX_PARTICIPANTS, parseRoomForm } from "@/modules/rooms/create-room-schema";
import { ROOM_TITLE_MAX_LENGTH } from "@/modules/rooms/types";

const e = messages.Rooms.form.errors;
const ALINA = "a0000000-0000-4000-8000-000000000002";

describe("форма «Новая комната»", () => {
  it("обрезает пробелы; участников может не быть", () => {
    expect(parseRoomForm({ title: "  Ретро 24 ", type: "retro" })).toEqual({
      success: true,
      data: { title: "Ретро 24", type: "retro", participantIds: [] },
    });
  });

  it("участники — только uuid", () => {
    expect(parseRoomForm({ title: "Х", type: "planning", participantIds: [ALINA] })).toMatchObject({
      success: true,
      data: { participantIds: [ALINA] },
    });
    expect(parseRoomForm({ title: "Х", type: "planning", participantIds: ["1 or 1=1"] })).toEqual({
      success: false,
      fieldErrors: { participantIds: e.participants },
    });
  });

  it("пустая форма: по ошибке у названия и типа", () => {
    expect(parseRoomForm({})).toEqual({
      success: false,
      fieldErrors: { title: e.titleRequired, type: e.type, participantIds: undefined },
    });
  });

  it("слишком длинное название, неизвестный тип, слишком много участников", () => {
    const result = parseRoomForm({
      title: "я".repeat(ROOM_TITLE_MAX_LENGTH + 1),
      type: "party",
      participantIds: Array.from({ length: MAX_PARTICIPANTS + 1 }, () => ALINA),
    });
    expect(result).toEqual({
      success: false,
      fieldErrors: {
        title: `Название не длиннее ${ROOM_TITLE_MAX_LENGTH} символов`,
        type: e.type,
        participantIds: e.participants,
      },
    });
  });
});
