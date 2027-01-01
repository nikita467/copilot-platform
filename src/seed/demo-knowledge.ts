import type { EntryContent, KnowledgeLinkType, LinkTarget } from "@/modules/knowledge/types";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Демо-записи базы знаний «Кварты». Тексты опираются на остальные демо-данные: падение конверсии
 * с 62% до 51%, перегруз Артёма, задачи и агентов.
 */

export type DemoKnowledgeEntry = {
  id: string;
  title: string;
  authorId: string;
  /** Сколько часов назад от запуска seed создана запись. */
  hoursAgo: number;
  /** Кто и когда отметил «Проверено». Нет — запись не проверена. */
  review?: { byId: string; hoursAgo: number };
} & EntryContent;

export type DemoKnowledgeLink = {
  id: string;
  sourceEntryId: string;
  type: KnowledgeLinkType;
  target: LinkTarget;
};

const entry = (n: number) => `a2000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const link = (n: number) => `a3000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const KNOWLEDGE_IDS = {
  simplifyPayment: entry(1),
  dropReasons: entry(2),
  conversion: entry(3),
  release: entry(4),
  competitors: entry(5),
  onboarding: entry(6),
  teamLoad: entry(7),
  loadLimit: entry(8),
  weeklyReport: entry(9),
  caseComplaints: entry(10),
  caseMockups: entry(11),
} as const;

const ids = KNOWLEDGE_IDS;

export const DEMO_KNOWLEDGE_ENTRIES: DemoKnowledgeEntry[] = [
  {
    id: ids.simplifyPayment,
    title: "Решение: упростить экран оплаты",
    type: "decision",
    body: "Оставляем на экране оплаты один способ по умолчанию, остальные убираем под кнопку «Другой способ».\n\nПочему: люди уходят с экрана, не дойдя до подтверждения. Ждём, что конверсия вернётся к прежним 62%.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 30,
  },
  {
    id: ids.dropReasons,
    title: "Исследование: причины падения конверсии",
    type: "research",
    body: "Конверсия оплаты за неделю упала с 62% до 51%.\n\nЧто нашли:\n— на экране оплаты слишком много полей и способов оплаты;\n— кнопка подтверждения на небольших телефонах уходит за край экрана.\n\nВывод: начинать с экрана оплаты.",
    authorId: MEMBER_IDS.maria,
    hoursAgo: 54,
  },
  {
    id: ids.conversion,
    title: "Метрика: конверсия оплаты",
    type: "metric",
    body: "Доля людей, которые открыли экран оплаты и завершили платёж. Считаем по неделям.\n\nОбычный уровень — 62%, последнее значение — 51%.",
    authorId: MEMBER_IDS.maria,
    hoursAgo: 240,
  },
  {
    id: ids.release,
    title: "Договорённость: релиз 2.0",
    type: "agreement",
    body: "Релиз 2.0 выходит только после полного регресс-тестирования платежей.\n\nЗа план отвечает Никита, за проверку — Денис. Новые задачи в релиз добавляем только вместе.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 70,
  },
  {
    id: ids.competitors,
    title: "Исследование: сравнение конкурентов",
    type: "research",
    body: "Сравнили оплату и первый запуск в пяти вымышленных приложениях.\n\nОбщее у лучших: оплата в два касания и знакомство с приложением не длиннее трёх шагов.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 130,
  },
  {
    id: ids.onboarding,
    title: "Решение: новый онбординг в три шага",
    type: "decision",
    body: "Сокращаем знакомство с приложением до трёх шагов: телефон, карта, первый платёж. Остальное подсказываем по ходу.",
    authorId: MEMBER_IDS.alina,
    hoursAgo: 100,
  },
  {
    id: ids.teamLoad,
    title: "Метрика: загрузка команды",
    type: "metric",
    body: "Сумма оценок незакрытых задач человека, делённая на его часы в неделю. Выше 100% — перегруз.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 220,
  },
  {
    id: ids.loadLimit,
    title: "Договорённость: не загружать людей выше 100%",
    type: "agreement",
    body: "Если у человека больше 100% загрузки, сначала передаём задачу с самым низким приоритетом, а потом берём новую.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 190,
  },
  {
    id: ids.weeklyReport,
    title: "Договорённость: отчёт по пятницам",
    type: "agreement",
    body: "Каждую пятницу собираем короткий отчёт: что закрыли, что просрочено, кто перегружен.",
    authorId: MEMBER_IDS.maria,
    hoursAgo: 160,
  },
  {
    id: ids.caseComplaints,
    title: "Разбор: оплата не проходила с первого раза",
    type: "case",
    problem:
      "В поддержку пришли жалобы: после нажатия «Оплатить» экран показывал ошибку, хотя платёж проходил. Люди нажимали ещё раз.",
    actions:
      "Нашли причину: экран не дожидался ответа, если тот шёл дольше пяти секунд. Увеличили ожидание и закрыли повторное нажатие, пока платёж идёт.",
    result: "За неделю после исправления новых жалоб не было.",
    authorId: MEMBER_IDS.artem,
    hoursAgo: 80,
    review: { byId: MEMBER_IDS.nikita, hoursAgo: 75 },
  },
  {
    id: ids.caseMockups,
    title: "Разбор: макеты онбординга пришли в середине спринта",
    type: "case",
    problem:
      "Макеты онбординга пришли в середине спринта 24, и разработка ждала их несколько дней.",
    actions:
      "Договорились на ретро: задача попадает в спринт, только когда макеты готовы. Проверяем это на груминге.",
    result: "Перед спринтом 25 проверили все задачи: макеты были готовы заранее.",
    authorId: MEMBER_IDS.nikita,
    hoursAgo: 60,
  },
];

const toEntry = (id: string): LinkTarget => ({ kind: "entry", id });
const toTask = (n: number): LinkTarget => ({ kind: "task", id: demoTaskId(n) });
const toAgent = (id: string): LinkTarget => ({ kind: "agent", id });

const LINKS: [source: string, type: KnowledgeLinkType, target: LinkTarget][] = [
  [ids.simplifyPayment, "based_on", toEntry(ids.dropReasons)],
  [ids.simplifyPayment, "affects", toEntry(ids.conversion)],
  [ids.simplifyPayment, "affects", toTask(1)],
  [ids.dropReasons, "based_on", toEntry(ids.conversion)],
  [ids.dropReasons, "relates_to", toAgent(AGENT_IDS.analyst)],
  [ids.dropReasons, "relates_to", toTask(2)],
  [ids.conversion, "relates_to", toAgent(AGENT_IDS.analyst)],
  [ids.release, "affects", toTask(9)],
  [ids.release, "affects", toTask(8)],
  [ids.competitors, "based_on", toTask(11)],
  [ids.competitors, "affects", toEntry(ids.simplifyPayment)],
  [ids.onboarding, "affects", toTask(3)],
  [ids.onboarding, "based_on", toEntry(ids.competitors)],
  [ids.teamLoad, "relates_to", toAgent(AGENT_IDS.planner)],
  [ids.loadLimit, "based_on", toEntry(ids.teamLoad)],
  [ids.loadLimit, "affects", toTask(5)],
  [ids.weeklyReport, "relates_to", toAgent(AGENT_IDS.reporter)],
  [ids.caseComplaints, "affects", toTask(8)],
  [ids.caseComplaints, "relates_to", toEntry(ids.conversion)],
  [ids.caseMockups, "affects", toTask(3)],
  [ids.caseMockups, "relates_to", toEntry(ids.onboarding)],
];

export const DEMO_KNOWLEDGE_LINKS: DemoKnowledgeLink[] = LINKS.map(
  ([sourceEntryId, type, target], index) => ({ id: link(index + 1), sourceEntryId, type, target }),
);
