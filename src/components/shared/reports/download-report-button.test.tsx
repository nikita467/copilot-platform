// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";

import { DownloadReportButton } from "./download-report-button";

const t = messages.Report.pdf;
const fetchMock = vi.fn<typeof fetch>();
const saved: string[] = [];

beforeEach(() => {
  fetchMock.mockReset();
  saved.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = () => "blob:report";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const button = () => screen.getByRole("button", { name: t.download });
const status = () => screen.getByRole("status").textContent;

it("сохраняет файл под именем от сервера; второе нажатие во время ожидания ничего не делает", async () => {
  let respond: (response: Response) => void = () => {};
  fetchMock.mockReturnValue(new Promise((resolve) => (respond = resolve)));
  render(<DownloadReportButton />);
  fireEvent.click(button());
  fireEvent.click(button());
  expect(status()).toBe(t.pending);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/reports/weekly", { method: "POST" });

  const headers = { "Content-Disposition": 'attachment; filename="weekly-report-2026-12-24.pdf"' };
  respond(new Response("%PDF-", { headers }));
  await waitFor(() => expect(status()).toBe(t.done));
  expect(saved).toEqual(["weekly-report-2026-12-24.pdf"]);
});

it("отказ сервера и обрыв сети видны текстом, файла нет, можно повторить", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<DownloadReportButton />);
  fetchMock.mockResolvedValueOnce(
    Response.json({ error: messages.Auth.forbidden }, { status: 403 }),
  );
  fireEvent.click(button());
  await waitFor(() => expect(status()).toBe(messages.Auth.forbidden));

  fetchMock.mockRejectedValueOnce(new TypeError("offline"));
  fireEvent.click(button());
  await waitFor(() => expect(status()).toBe(t.error));
  expect(saved).toEqual([]);
});
