// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import type { AgentCard } from "@/modules/agents/service";
import type { AiServiceCard } from "@/modules/ai-services/types";
import type { RoomView } from "@/modules/rooms/types";
import type { MemberLoad } from "@/modules/team/service";

import AgentPage from "./agents/[id]/page";
import { loadAgentCard } from "./agents/controller";
import AiServicePage from "./ai-services/[id]/page";
import { loadAiServiceCard } from "./ai-services/controller";
import { loadRoomPage } from "./rooms/[id]/controller";
import RoomPage from "./rooms/[id]/page";
import { loadRooms } from "./rooms/controller";
import { RoomsListSection } from "./rooms/list-section";
import { loadTeam } from "./team/controller";
import { TeamSection } from "./team/team-section";

// Что видит роль в комнатах, агентах, команде и ИИ-сервисах. Задачи — в tasks/role-access.test.tsx.
// Отказ сервера проверяют тесты сервисов.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/current-member", () => ({ currentUserCan: vi.fn() }));
vi.mock("./agents/actions", () => ({
  setAgentStatusAction: vi.fn(),
  runMetricsCheckAction: vi.fn(),
}));
vi.mock("./team/actions", () => ({ runWorkloadCheckAction: vi.fn() }));
vi.mock("./ai-services/actions", () => ({ runAiServiceAction: vi.fn() }));
vi.mock("./tasks/actions", () => ({
  createTaskAction: vi.fn(),
  loadAssigneeOptionsAction: vi.fn(),
}));
vi.mock("./rooms/[id]/actions", () => ({
  addAgendaItemAction: vi.fn(),
  castVoteAction: vi.fn(),
  closeRoomAction: vi.fn(),
  recordDecisionAction: vi.fn(),
}));
vi.mock("./rooms/[id]/outcome-actions", () => ({
  convertToEntryAction: vi.fn(),
  convertToTaskAction: vi.fn(),
}));
vi.mock("./rooms/[id]/retro-actions", () => ({
  addRetroCardAction: vi.fn(),
  deleteRetroCardAction: vi.fn(),
  updateRetroCardAction: vi.fn(),
}));
vi.mock("./agents/controller", () => ({ loadAgentCard: vi.fn() }));
vi.mock("./ai-services/controller", () => ({ loadAiServiceCard: vi.fn() }));
vi.mock("./rooms/controller", () => ({ loadRooms: vi.fn() }));
vi.mock("./rooms/[id]/controller", () => ({ loadRoomPage: vi.fn() }));
vi.mock("./team/controller", () => ({ loadTeam: vi.fn() }));

const allow = (allowed: boolean) => vi.mocked(currentUserCan).mockResolvedValue(allowed);
const button = (name: string | RegExp) => screen.queryByRole("button", { name });
const page = (id: string) =>
  ({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }) as never;

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("агент", () => {
  const agent = (key: AgentCard["key"]): AgentCard => ({
    id: "a1",
    key,
    name: "Агент",
    role: "Следит",
    capabilities: ["Читает"],
    status: "active",
    history: [],
  });
  const checks = [
    ["metrics_analyst", messages.Agents.metricsCheck.button],
    ["load_planner", messages.Agents.workloadCheck.button],
  ] as const;

  it.each(checks)("%s: управление — только с правом, иначе объяснение", async (key, check) => {
    vi.mocked(loadAgentCard).mockResolvedValue(agent(key));
    allow(true);
    render(await AgentPage(page("a1")));
    expect(currentUserCan).toHaveBeenCalledWith("agents.manage");
    expect(button(check)).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByText(messages.Agents.readOnly)).toBeNull();
    cleanup();

    allow(false);
    render(await AgentPage(page("a1")));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(messages.Agents.readOnly)).toBeTruthy();
  });
});

it("команда: «Проверить нагрузку» — только с правом, цифры видят все", async () => {
  const { button: check, readOnly } = messages.Agents.workloadCheck;
  const load = [
    {
      id: "m1",
      fullName: "Артём",
      role: "developer",
      loadHours: 8,
      capacityHours: 10,
      percent: 80,
    },
  ] as unknown as MemberLoad[];
  vi.mocked(loadTeam).mockResolvedValue({ load, proposals: [] });
  allow(true);
  render(await TeamSection());
  expect(currentUserCan).toHaveBeenCalledWith("agents.manage");
  expect(button(check)).toBeTruthy();
  cleanup();

  allow(false);
  render(await TeamSection());
  expect(button(check)).toBeNull();
  expect(screen.getByText(readOnly)).toBeTruthy();
  expect(screen.getAllByText("Артём").length).toBeGreaterThan(0);
});

describe("ИИ-сервис", () => {
  const t = messages.AiServices;
  const service = (disabledReason: string | null) =>
    ({
      id: "s1",
      name: "Резюме",
      category: "text",
      examples: [],
      status: disabledReason ? "disabled" : "enabled",
      disabledReason,
      runs: 0,
      lastRunAt: null,
      history: [],
      sampleInput: null,
    }) as unknown as AiServiceCard;

  it("«Запустить» — только с правом, иначе объяснение", async () => {
    vi.mocked(loadAiServiceCard).mockResolvedValue(service(null));
    allow(true);
    render(await AiServicePage(page("s1")));
    expect(currentUserCan).toHaveBeenCalledWith("aiServices.run");
    expect(button("Запустить: Резюме")).toBeTruthy();
    cleanup();

    allow(false);
    render(await AiServicePage(page("s1")));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(t.readOnly)).toBeTruthy();
  });

  it("выключенный: причину видит и тот, кто не запускает", async () => {
    vi.mocked(loadAiServiceCard).mockResolvedValue(service("Источник не подключён."));
    allow(false);
    render(await AiServicePage(page("s1")));
    expect(screen.getByText("Сервис выключен. Источник не подключён.")).toBeTruthy();
    expect(screen.queryByText(t.readOnly)).toBeNull();
  });
});

describe("комната", () => {
  const t = messages.Rooms;
  // Флаги can сервис уже посчитал с учётом роли; здесь человек — ведущий.
  const room = (can: boolean): RoomView => ({
    id: "r1",
    type: "planning",
    title: "Планирование",
    status: "open",
    facilitator: { id: "me", name: "Никита" },
    participants: [{ id: "me", name: "Никита" }],
    createdAt: "2026-12-18T09:00:00.000Z",
    viewerId: "me",
    closedAt: null,
    agenda: [],
    retroCards: [],
    can: { vote: can, manage: can, addCards: false, convert: can },
  });
  const open = async (can: boolean) => {
    allow(can);
    vi.mocked(loadRoomPage).mockResolvedValue({
      room: room(can),
      backlog: [],
      loadedAt: "2026-12-18T09:00:00.000Z",
    });
    render(await RoomPage(page("r1")));
  };

  it("ведущий с правом закрывает комнату, объяснения нет", async () => {
    await open(true);
    expect(currentUserCan).toHaveBeenCalledWith("rooms.edit");
    expect(button(t.room.close.button)).toBeTruthy();
    expect(screen.queryByText(messages.Auth.readOnly)).toBeNull();
  });

  it("ведущий-наблюдатель закрыть не может; «Обновить» остаётся", async () => {
    await open(false);
    expect(button(t.room.close.button)).toBeNull();
    expect(button(new RegExp(t.room.refresh))).toBeTruthy();
    expect(screen.getByText(messages.Auth.readOnly)).toBeTruthy();
    expect(screen.getByText(t.room.agenda.emptyView)).toBeTruthy();
  });

  it("пустой список не предлагает создать комнату тому, кто не может", async () => {
    vi.mocked(loadRooms).mockResolvedValue([]);
    allow(false);
    render(await RoomsListSection());
    expect(screen.getByText(t.emptyReadOnly)).toBeTruthy();
    expect(screen.queryByText(t.emptyDescription)).toBeNull();
  });
});
