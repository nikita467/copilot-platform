"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Report.pdf;

type Status = { state: "idle" | "pending" | "done" } | { state: "error"; message: string };

/** Имя файла придумывает сервер; без него браузер назвал бы файл случайным набором букв. */
function readFileName(response: Response): string {
  const header = response.headers.get("Content-Disposition") ?? "";
  return /filename="([^"]+)"/.exec(header)?.[1] ?? "weekly-report.pdf";
}

function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Не сразу: некоторые браузеры начинают читать файл чуть позже нажатия.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Текст отказа для человека сервер присылает сам: нет прав, сессия закончилась. */
async function readError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const isKnown = typeof body === "object" && body !== null && "error" in body;
  return isKnown && typeof body.error === "string" ? body.error : t.error;
}

/** «Скачать PDF». Через fetch, а не ссылкой: так видно и ожидание, и ошибку. */
export function DownloadReportButton() {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const pending = status.state === "pending";

  async function download() {
    if (pending) return;
    setStatus({ state: "pending" });
    try {
      const response = await fetch("/api/reports/weekly", { method: "POST" });
      if (!response.ok) {
        setStatus({ state: "error", message: await readError(response) });
        return;
      }
      saveFile(await response.blob(), readFileName(response));
      setStatus({ state: "done" });
    } catch (error) {
      console.error(error);
      setStatus({ state: "error", message: t.error });
    }
  }

  const text = { idle: null, pending: t.pending, done: t.done };
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="button"
        aria-disabled={pending}
        onClick={() => void download()}
        className={cn(pending && "cursor-wait")}
      >
        <DownloadIcon aria-hidden data-icon="inline-start" />
        {t.download}
      </Button>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", status.state === "error" && "text-destructive")}
      >
        {status.state === "error" ? status.message : text[status.state]}
      </p>
    </div>
  );
}
