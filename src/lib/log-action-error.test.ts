import { redirect } from "next/navigation";
import { expect, it, vi } from "vitest";

import { logActionError } from "@/lib/log-action-error";

it("обычную ошибку пишет в лог, переадресацию пропускает дальше", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("сбой");
  logActionError(failure);
  expect(log).toHaveBeenCalledExactlyOnceWith(failure);

  let redirectError: unknown;
  try {
    redirect("/login");
  } catch (error) {
    redirectError = error;
  }
  expect(() => logActionError(redirectError)).toThrow(redirectError as Error);
  expect(log).toHaveBeenCalledTimes(1);
  log.mockRestore();
});
