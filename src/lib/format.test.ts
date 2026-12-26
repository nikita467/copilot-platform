import { describe, expect, it } from "vitest";

import {
  EMPTY_VALUE,
  formatDateTime,
  formatDueDate,
  formatHours,
  formatNumber,
  formatPercent,
  formatRice,
  formatWeeks,
} from "@/lib/format";

// Intl ставит неразрывные пробелы; для сравнения приводим их к обычным.
const plain = (text: string) => text.replace(/[  ]/g, " ");

describe("formatHours", () => {
  it("пишет часы с единицей", () => {
    expect(plain(formatHours(12))).toBe("12 ч");
    expect(plain(formatHours(1.5))).toBe("1,5 ч");
  });
});

describe("formatRice", () => {
  it("округляет до целого и разделяет тысячи", () => {
    expect(plain(formatRice(8533.333))).toBe("8 533");
    expect(formatRice(400)).toBe("400");
  });
});

describe("formatDueDate", () => {
  it("показывает день и месяц без сдвига даты", () => {
    expect(formatDueDate("2026-12-08")).toBe("8 дек.");
    expect(formatDueDate("2027-01-01")).toBe("1 янв.");
  });
});

describe("пустые значения", () => {
  it("показываются прочерком", () => {
    expect(formatHours(null)).toBe(EMPTY_VALUE);
    expect(formatRice(null)).toBe(EMPTY_VALUE);
    expect(formatDueDate(null)).toBe(EMPTY_VALUE);
  });
});

describe("числа RICE", () => {
  it("охват и влияние — числа с разделителем тысяч и запятой", () => {
    expect(plain(formatNumber(2000))).toBe("2 000");
    expect(formatNumber(0.25)).toBe("0,25");
  });

  it("уверенность в процентах, усилия в неделях", () => {
    expect(plain(formatPercent(80))).toBe("80 %");
    expect(plain(formatWeeks(0.5))).toBe("0,5 нед.");
  });

  it("пустые — прочерком", () => {
    expect(formatNumber(null)).toBe(EMPTY_VALUE);
    expect(formatPercent(null)).toBe(EMPTY_VALUE);
    expect(formatWeeks(null)).toBe(EMPTY_VALUE);
  });
});

describe("formatDateTime", () => {
  it("показывает день, месяц и время", () => {
    // Дата по местному времени компьютера, на котором идёт тест: часовой пояс не важен.
    expect(plain(formatDateTime(new Date(2026, 11, 5, 14, 30)))).toBe("5 дек., 14:30");
  });
});
