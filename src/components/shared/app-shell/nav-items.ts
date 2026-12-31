import {
  BellIcon,
  BotIcon,
  CalendarRangeIcon,
  LayoutDashboardIcon,
  ListTodoIcon,
  type LucideIcon,
  MessagesSquareIcon,
  NetworkIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
} from "lucide-react";

export type Section = {
  href: string;
  label: string;
  icon: LucideIcon;
};

// Тексты пока на русском прямо здесь; при подключении next-intl переедут в словарь.
const SECTIONS = {
  dashboard: {
    href: "/dashboard",
    label: "Дашборд",
    icon: LayoutDashboardIcon,
  },
  tasks: {
    href: "/tasks",
    label: "Задачи",
    icon: ListTodoIcon,
  },
  sprints: {
    href: "/sprints",
    label: "Спринты",
    icon: CalendarRangeIcon,
  },
  team: {
    href: "/team",
    label: "Команда",
    icon: UsersIcon,
  },
  agents: {
    href: "/agents",
    label: "Агенты",
    icon: BotIcon,
  },
  aiServices: {
    href: "/ai-services",
    label: "AI-сервисы",
    icon: SparklesIcon,
  },
  rooms: {
    href: "/rooms",
    label: "Комнаты",
    icon: MessagesSquareIcon,
  },
  knowledge: {
    href: "/knowledge",
    label: "База знаний",
    icon: NetworkIcon,
  },
  notifications: {
    href: "/notifications",
    label: "Уведомления",
    icon: BellIcon,
  },
  settings: {
    href: "/settings",
    label: "Настройки",
    icon: SettingsIcon,
  },
} satisfies Record<string, Section>;

export type SectionId = keyof typeof SECTIONS;

/** Разделы в том порядке, в котором они стоят в меню. */
export const NAV_ITEMS: Section[] = Object.values(SECTIONS);

export const HOME_HREF = SECTIONS.dashboard.href;

export function getSection(id: SectionId): Section {
  return SECTIONS[id];
}

/** Пункт меню активен на своей странице и на вложенных: /tasks/123 → «Задачи». */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findSection(pathname: string): Section | undefined {
  return NAV_ITEMS.find((item) => isActivePath(pathname, item.href));
}
