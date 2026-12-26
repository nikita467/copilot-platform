import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";

import { findCurrentUser } from "@/lib/current-member";
import type { CurrentUser } from "@/modules/auth/types";
import { searchEverything } from "@/modules/search/service";

import { GET } from "./route";

vi.mock("@/lib/current-member", () => ({ findCurrentUser: vi.fn() }));
vi.mock("@/modules/search/service", () => ({ searchEverything: vi.fn() }));

const search = () => GET(new NextRequest("http://localhost/api/search?q=оплата"));

it("без входа — 401, поиск не запускается; после входа — результаты", async () => {
  vi.mocked(findCurrentUser).mockResolvedValue(null);
  expect((await search()).status).toBe(401);
  expect(searchEverything).not.toHaveBeenCalled();

  vi.mocked(findCurrentUser).mockResolvedValue({ memberId: "me" } as CurrentUser);
  vi.mocked(searchEverything).mockResolvedValue({ tasks: [], people: [] } as never);
  expect((await search()).status).toBe(200);
});
