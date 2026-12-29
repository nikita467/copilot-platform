/** Неделя команды: что закрыли с понедельника по воскресенье. */
export type VelocityWeek = {
  /** Понедельник, YYYY-MM-DD. */
  weekStart: string;
  tasks: number;
  /** Сумма оценок закрытых задач. */
  hours: number;
  /** Закрытые задачи без оценки: в часы они не вошли. */
  unestimated: number;
};

/** Сколько дней задача идёт от «В работе» до «Готово». count — по скольким задачам посчитано. */
export type CycleTime = { medianDays: number; count: number };

export type Forecast =
  /** Незавершённых задач нет. */
  | { kind: "nothing_left" }
  /** Полных недель истории меньше, чем нужно. */
  | { kind: "not_enough_history" }
  /** Ни у одной незавершённой задачи нет оценки. */
  | { kind: "no_estimates" }
  /** За все недели не закрыли ни часа: делить не на что. */
  | { kind: "no_pace" }
  | {
      kind: "range";
      from: number;
      /** null — в худшие недели не закрывали ничего, верхней границы нет. */
      to: number | null;
      remainingHours: number;
      /** Незавершённые задачи без оценки: в прогноз они не вошли. */
      unestimated: number;
    };

export type DeliveryMetrics = {
  /** Полные недели от старой к новой, не больше шести. Пусто — истории ещё нет. */
  weeks: VelocityWeek[];
  averageHours: number | null;
  /** null — нет задач, у которых известны и начало, и конец. */
  cycleTime: CycleTime | null;
  forecast: Forecast;
};
