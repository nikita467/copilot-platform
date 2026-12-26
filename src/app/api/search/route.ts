import type { NextRequest } from "next/server";

import { findCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { loginRequired } from "@/lib/login-required";
import messages from "@/messages/ru.json";
import { parseSearchQuery } from "@/modules/search/schema";
import { searchEverything } from "@/modules/search/service";

// Контроллер поиска: проверяет запрос схемой Zod и зовёт сервис. В базу не ходит.

/** GET /api/search?q=… → { tasks, people } */
export async function GET(request: NextRequest) {
  const query = parseSearchQuery({ q: request.nextUrl.searchParams.get("q") ?? undefined });
  if (query === null) {
    return Response.json({ error: messages.Search.tooLong }, { status: 400 });
  }

  try {
    if ((await findCurrentUser()) === null) return loginRequired();
    const results = await searchEverything(query.q, toLocalIsoDate(new Date()));
    return Response.json(results);
  } catch (error) {
    // Подробности — только в лог сервера: в ответе не должно быть устройства базы.
    console.error(error);
    return Response.json({ error: messages.Search.error }, { status: 500 });
  }
}
