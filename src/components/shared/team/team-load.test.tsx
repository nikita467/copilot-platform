// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import type { MemberLoad } from "@/modules/team/service";

import { TeamLoadBars } from "./team-load-bars";
import { TeamLoadTable } from "./team-load-table";

afterEach(cleanup);

const member = (fullName: string, busyHours: number, percent: number | null): MemberLoad => ({
  id: fullName,
  fullName,
  busyHours,
  capacityHours: percent === null ? 0 : 30,
  percent,
});

const LOAD = [
  member("Артём", 38, 127),
  member("Никита", 24, 80),
  member("Мария", 0, 0),
  member("Гость", 5, null),
];

/** Intl ставит неразрывные пробелы — для сравнения меняем их на обычные. */
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

it("у полосы есть подпись, значение и уровень словами, шкала общая", () => {
  render(<TeamLoadBars load={LOAD} />);
  const overloaded = screen.getByRole("meter", { name: "Нагрузка: Артём" });
  expect(overloaded.getAttribute("aria-valuenow")).toBe("127");
  expect(overloaded.getAttribute("aria-valuemax")).toBe("127");
  expect(plain(overloaded.getAttribute("aria-valuetext"))).toBe("127 %, 38 ч из 30 ч, Перегруз");
  const idle = screen.getByRole("meter", { name: "Нагрузка: Мария" });
  expect(idle.getAttribute("aria-valuenow")).toBe("0");
  expect(idle.getAttribute("aria-valuemax")).toBe("127");
});

it("уровень виден иконкой и текстом, без нормы полосы нет", () => {
  render(<TeamLoadBars load={LOAD} />);
  const labels = ["Перегруз", "Внимание", "Нормально", "Норма не задана"];
  screen.getAllByRole("listitem").forEach((item, index) => {
    const badge = within(item).getByText(labels[index]);
    expect(badge.querySelector("svg")).not.toBeNull();
  });
  expect(screen.getAllByRole("meter")).toHaveLength(3);
});

it("в таблице те же числа; область прокрутки доступна с клавиатуры", () => {
  render(<TeamLoadTable load={LOAD} />);
  const rows = screen.getAllByRole("row").slice(1);
  const cells = rows.map((row) =>
    within(row)
      .getAllByRole("cell")
      .map((cell) => plain(cell.textContent)),
  );
  expect(cells).toEqual([
    ["38 ч", "30 ч", "127 %", "Перегруз"],
    ["24 ч", "30 ч", "80 %", "Внимание"],
    ["0 ч", "30 ч", "0 %", "Нормально"],
    ["5 ч", "0 ч", "—", "Норма не задана"],
  ]);
  const region = screen.getByRole("region", { name: "Таблица загрузки, листается вбок" });
  expect(region.tabIndex).toBe(0);
});
