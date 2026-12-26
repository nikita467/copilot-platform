import messages from "@/messages/ru.json";

/** Ответ API тому, кто не вошёл. Не переадресация: fetch принял бы страницу входа за данные. */
export function loginRequired(): Response {
  return Response.json({ error: messages.Auth.loginRequired }, { status: 401 });
}
