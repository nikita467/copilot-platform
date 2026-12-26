import { getServerSession } from "next-auth";
import { beforeEach, expect, it, vi } from "vitest";

import { currentUserCan, findCurrentUser, getCurrentMemberId } from "@/lib/current-member";
import { getActiveUser } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/modules/auth/auth-options", () => ({ getAuthOptions: () => ({}) }));
vi.mock("@/modules/auth/service", () => ({ getActiveUser: vi.fn() }));

const ALINA: CurrentUser = {
  userId: "u-alina",
  memberId: "m-alina",
  name: "Алина",
  email: "alina@x.example",
  role: "member",
  theme: null,
};

beforeEach(() => {
  vi.mocked(getServerSession).mockReset();
  vi.mocked(getActiveUser).mockReset();
});

it("действия идут от имени того, кто вошёл", async () => {
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: "u-alina" } });
  vi.mocked(getActiveUser).mockResolvedValue(ALINA);
  expect(await getCurrentMemberId()).toBe("m-alina");
  expect(getActiveUser).toHaveBeenCalledWith("u-alina");
});

it("без входа — null и переход на /login, база не нужна", async () => {
  vi.mocked(getServerSession).mockResolvedValue(null);
  expect(await findCurrentUser()).toBeNull();
  await expect(getCurrentMemberId()).rejects.toMatchObject({
    digest: expect.stringContaining("/login"),
  });
  expect(getActiveUser).not.toHaveBeenCalled();
});

it("cookie есть, а человека уже удалили — тоже на /login", async () => {
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: "u-alina" } });
  vi.mocked(getActiveUser).mockResolvedValue(null);
  await expect(getCurrentMemberId()).rejects.toMatchObject({
    digest: expect.stringContaining("/login"),
  });
});

it("право для интерфейса считается по роли из базы", async () => {
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: "u-alina" } });
  vi.mocked(getActiveUser).mockResolvedValue(ALINA);
  expect(await currentUserCan("tasks.edit")).toBe(true);
  expect(await currentUserCan("agents.manage")).toBe(false);
  vi.mocked(getActiveUser).mockResolvedValue({ ...ALINA, role: "viewer" });
  expect(await currentUserCan("tasks.edit")).toBe(false);
});
