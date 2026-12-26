import { describe, expect, it } from "vitest";

import { checkRoomAccess } from "@/modules/rooms/access";

const open = { status: "open", facilitatorId: "nikita" } as const;
const closed = { status: "closed", facilitatorId: "nikita" } as const;
const participants = ["nikita", "alina"];

describe("checkRoomAccess", () => {
  it("в открытой комнате участник голосует, ведущий управляет", () => {
    expect(checkRoomAccess(open, participants, "alina", "vote")).toBe("ok");
    expect(checkRoomAccess(open, participants, "nikita", "vote")).toBe("ok");
    expect(checkRoomAccess(open, participants, "nikita", "manage")).toBe("ok");
  });

  it("не участник не голосует, участник не управляет", () => {
    expect(checkRoomAccess(open, participants, "denis", "vote")).toBe("forbidden");
    expect(checkRoomAccess(open, participants, "alina", "manage")).toBe("forbidden");
  });

  it("закрытая комната только для чтения — для всех, даже для ведущего", () => {
    for (const member of ["nikita", "alina", "denis"]) {
      expect(checkRoomAccess(closed, participants, member, "vote")).toBe("closed");
      expect(checkRoomAccess(closed, participants, member, "manage")).toBe("closed");
    }
  });
});
