import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

import { loginRequired } from "@/lib/login-required";
import { readAuthSecret } from "@/modules/auth/auth-env";
import { buildLoginHref, LOGIN_PATH } from "@/modules/auth/login-path";

/** Открыто без входа. Всё остальное закрыто, включая новые страницы, о которых здесь забыли. */
function isPublic(pathname: string): boolean {
  return pathname === LOGIN_PATH || pathname.startsWith("/api/auth/");
}

/**
 * Первая проверка входа, до отрисовки страницы: есть ли действующая cookie. В базу не ходит.
 * Вторая, с базой, — getCurrentUser в контроллерах.
 */
export async function proxy(request: NextRequest): Promise<Response> {
  const { pathname, search } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const token = await getToken({ req: request, secret: readAuthSecret() });
  if (token?.sub) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return loginRequired();
  }
  // 303: после отправки формы браузер откроет страницу входа, а не отправит форму туда.
  return NextResponse.redirect(new URL(buildLoginHref(pathname + search), request.url), 303);
}

export const config = {
  // Стили, скрипты и картинки нужны и странице входа.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$|theme-init\\.js$).*)"],
};
