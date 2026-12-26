import { beforeEach, expect, it, vi } from "vitest";

import { withTransaction } from "@/lib/db/client";
import { can } from "@/modules/auth/permissions";

import { renameSelf, setOwnTheme } from "./service";

vi.mock("@/lib/db/client", () => ({ withTransaction: vi.fn() }));
vi.mock("@/modules/auth/permissions", () => ({ can: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

// Сейчас право есть у всех ролей. Проверяем, что сервисы его всё равно спрашивают:
// если у роли его заберут, до базы дело не дойдёт.
it("без права profile.edit — отказ до транзакции", async () => {
  vi.mocked(can).mockReturnValue(false);
  const actor = { memberId: "me", role: "viewer" } as const;
  const denied = { success: false, reason: "forbidden" };
  expect(await renameSelf("Саша", actor)).toEqual(denied);
  expect(await setOwnTheme("light", actor)).toEqual(denied);
  expect(can).toHaveBeenCalledWith("viewer", "profile.edit");
  expect(withTransaction).not.toHaveBeenCalled();
});
