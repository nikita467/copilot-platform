import messages from "@/messages/ru.json";

import { OptionLink } from "./option-link";

const t = messages.TasksPage;

type AssigneeOptionsProps = {
  assignees: { id: string; fullName: string }[];
  /** Выбранный исполнитель, null — задачи всех. */
  current: string | null;
  /** Строит адрес — передаёт страница, чтобы компонент не знал про маршруты. */
  hrefFor: (assigneeId: string | null) => string;
};

/** Фильтр доски по исполнителю: «Все» и имена участников. */
export function AssigneeOptions({ assignees, current, hrefFor }: AssigneeOptionsProps) {
  const options = [
    { id: null, label: t.filterAll },
    ...assignees.map(({ id, fullName }) => ({ id, label: fullName })),
  ];
  return (
    <nav aria-label={t.assigneeFilterLabel}>
      <ul className="flex flex-wrap gap-2">
        {options.map(({ id, label }) => (
          <li key={id ?? "all"}>
            <OptionLink href={hrefFor(id)} active={id === current}>
              {label}
            </OptionLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
