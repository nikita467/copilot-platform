import { findCurrentUser } from "@/lib/current-member";
import { loginRequired } from "@/lib/login-required";
import messages from "@/messages/ru.json";
import { exportWeeklyReport } from "@/modules/reports/export-service";

// Контроллер скачивания. Входных данных нет: период всегда «последние 7 дней», человек — из сессии.

/**
 * POST /api/reports/weekly → файл PDF. POST, а не GET: скачивание пишется в журнал, и его не должны
 * запускать предзагрузка ссылок или картинка на чужом сайте.
 */
export async function POST() {
  try {
    const user = await findCurrentUser();
    if (user === null) return loginRequired();
    const result = await exportWeeklyReport(new Date(), {
      memberId: user.memberId,
      role: user.role,
    });
    if (!result.success) return Response.json({ error: messages.Auth.forbidden }, { status: 403 });

    return new Response(new Uint8Array(result.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // Подробности — только в лог сервера: в ответе не должно быть устройства базы.
    console.error(error);
    return Response.json({ error: messages.Report.pdf.error }, { status: 500 });
  }
}
