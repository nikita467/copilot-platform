// Точка входа для `pnpm db:seed`: загружает демо-проект «Кварта» в локальную базу.
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { readDemoPassword } from "@/seed/demo-users";
import { seedDemoData } from "@/seed/seed";

async function main() {
  loadLocalEnv();
  // Проверяем пароль до подключения к базе: без него входить будет некому.
  const demoPassword = readDemoPassword();
  try {
    const {
      users,
      members,
      tasks,
      events,
      notifications,
      proposals,
      agents,
      metricDays,
      aiServices,
      knowledgeEntries,
      knowledgeLinks,
      rooms,
      sprints,
    } = await seedDemoData(getDb(), new Date(), { demoPassword });
    console.log(
      `Демо-данные «Кварта» загружены: ${users} пользователей, ${members} участников, ${tasks} задач, ${events} событий, уведомлений: ${notifications}, предложений: ${proposals}, агентов: ${agents}, дней с метриками: ${metricDays}, AI-сервисов: ${aiServices}, записей базы знаний: ${knowledgeEntries}, связей: ${knowledgeLinks}, комнат: ${rooms}, спринтов: ${sprints}.`,
    );
  } finally {
    await closeDb();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Не удалось загрузить демо-данные:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
