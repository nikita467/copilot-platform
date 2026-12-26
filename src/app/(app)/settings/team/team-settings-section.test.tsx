// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import type { MemberSettings } from "@/modules/team/members-service";

import { updateMemberAction } from "./actions";
import { loadTeamSettings } from "./controller";
import { TeamSettingsSection } from "./team-settings-section";

vi.mock("./actions", () => ({ updateMemberAction: vi.fn() }));
vi.mock("./controller", () => ({ loadTeamSettings: vi.fn() }));

const t = messages.Settings.team;
const action = vi.mocked(updateMemberAction);

const member = (fields: Partial<MemberSettings>): MemberSettings => ({
  id: "m1",
  fullName: "Никита",
  position: "product_manager",
  weeklyCapacityHours: 40,
  isSelf: false,
  appRole: null,
  ...fields,
});

async function open(members: MemberSettings[], canManage: boolean) {
  vi.mocked(loadTeamSettings).mockResolvedValue({ members, canManage });
  render(await TeamSettingsSection());
}

const row = (name: RegExp) => within(screen.getByRole("listitem", { name }));

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

it("владелец меняет роль: уходит только она, результат озвучен", async () => {
  action.mockResolvedValue({ hoursError: null, message: t.saved, isError: false });
  await open(
    [
      member({ isSelf: true, appRole: "owner" }),
      member({ id: "m2", fullName: "Артём", position: "developer", appRole: "member" }),
    ],
    true,
  );
  expect(row(/Никита/).queryByRole("combobox")).toBeNull();
  expect(row(/Никита/).getByText(t.ownRoleHint)).toBeTruthy();

  const user = userEvent.setup();
  await user.selectOptions(row(/Артём/).getByLabelText(t.appRole), "viewer");
  await user.click(screen.getByRole("button", { name: `${t.submit}: Артём` }));
  await waitFor(() => expect(row(/Артём/).getByRole("status").textContent).toBe(t.saved));
  expect(action.mock.calls[0][0]).toBe("m2");
  expect([...action.mock.calls[0][2].entries()]).toEqual([["appRole", "viewer"]]);
});

it("ошибка в часах: фокус в поле, введённое не пропало", async () => {
  action.mockResolvedValue({ hoursError: "от 0 до 80", message: null, isError: true });
  await open([member({ appRole: "member" })], true);
  const user = userEvent.setup();
  const hours = row(/Никита/).getByLabelText<HTMLInputElement>(new RegExp(t.hours));
  await user.clear(hours);
  await user.type(hours, "99{Enter}");
  const error = await screen.findByText("от 0 до 80");
  expect(hours.getAttribute("aria-describedby")).toContain(error.id);
  expect(document.activeElement).toBe(hours);
  expect(hours.value).toBe("99");
});

it("без права: состав виден, полей и кнопок нет, есть объяснение", async () => {
  await open([member({})], false);
  expect(screen.getByText("40 ч в неделю")).toBeTruthy();
  expect(screen.getByText(t.positions.product_manager)).toBeTruthy();
  expect(screen.getByText(t.readOnly)).toBeTruthy();
  for (const role of ["button", "combobox", "textbox"]) {
    expect(screen.queryByRole(role)).toBeNull();
  }
});

it("в команде никого — подсказка", async () => {
  await open([], true);
  expect(screen.getByText(messages.Team.emptyTitle)).toBeTruthy();
});
