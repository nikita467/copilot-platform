/**
 * Агенты. Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */

/** Постоянное имя агента для кода: по нему находим, чьё это действие. */
export const AGENT_KEYS = ["metrics_analyst", "load_planner", "report_writer"] as const;
export type AgentKey = (typeof AGENT_KEYS)[number];

export const AGENT_STATUSES = ["active", "paused"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

/** Что показать в истории агента: всё, его действия или паузы и включения. */
export const AGENT_HISTORY_FILTERS = ["all", "actions", "status"] as const;
export type AgentHistoryFilter = (typeof AGENT_HISTORY_FILTERS)[number];

export type Agent = {
  id: string;
  key: AgentKey;
  name: string;
  role: string;
  capabilities: string[];
  status: AgentStatus;
};

/** Действия самого агента. Паузы сюда не входят: их ставит человек. */
export type AgentActivity = {
  /** null — агент ещё ничего не сделал. */
  lastActionAt: Date | null;
  actionsLastDay: number;
};

export type AgentListItem = Agent & AgentActivity;
