import { CalendarDaysIcon, CalendarIcon, LockIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { DayStrip } from "@/components/shared/sprints/sprint-page/day-strip";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { fillTemplate } from "@/lib/fill-template";
import { formatFullDay, formatTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type {
  SprintDay,
  SprintDayEvent,
  SprintDayPerson,
  SprintDayTask,
} from "@/modules/sprints/types";

const t = messages.Sprints.sprint.days;
const { unassigned } = messages.Sprints.sprint.tasks;

function getEventText(event: SprintDayEvent): string {
  switch (event.type) {
    case "status":
      return t.events[event.status];
    case "assignee":
      return fillTemplate(t.events.assignee, {
        from: event.from ?? unassigned,
        to: event.to ?? unassigned,
      });
    default:
      return t.events[event.type];
  }
}

function DayTask({ task }: { task: SprintDayTask }) {
  return (
    <li className="flex flex-col gap-2 text-sm">
      <Link
        href={`/tasks/${task.taskId}`}
        className="self-start rounded-sm font-medium break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        {task.title}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={task.status} />
        {task.due && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full border bg-muted px-2 text-xs font-medium">
            <CalendarIcon aria-hidden className="size-3.5 shrink-0" />
            {t.due}
          </span>
        )}
      </div>
      {task.events.length > 0 && (
        <ul className="flex flex-col gap-1 text-muted-foreground">
          {task.events.map((event, index) => (
            <li key={index}>
              <time dateTime={event.at}>{formatTime(new Date(event.at))}</time>{" "}
              {getEventText(event)}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function PersonCard({ person }: { person: SprintDayPerson }) {
  return (
    <li className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground">
      <h4 className="flex items-center gap-2 text-sm font-semibold">
        {person.name !== null && (
          <span aria-hidden>
            <UserAvatar name={person.name} size="sm" />
          </span>
        )}
        {person.name ?? unassigned}
      </h4>
      {person.tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.noWork}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {person.tasks.map((task) => (
            <DayTask key={task.taskId} task={task} />
          ))}
        </ul>
      )}
    </li>
  );
}

function DayContent({ day }: { day: SprintDay }) {
  if (day.kind === "closed") {
    return <EmptyState icon={LockIcon} title={t.closedTitle} description={t.closedDescription} />;
  }
  if (day.people.length === 0) {
    const [title, description] =
      day.kind === "future"
        ? [t.noDueTitle, t.noDueDescription]
        : [t.emptyTitle, t.emptyDescription];
    return <EmptyState icon={CalendarDaysIcon} title={title} description={description} />;
  }
  return (
    <ul className="grid items-start gap-4 md:grid-cols-2">
      {day.people.map((person) => (
        <PersonCard key={person.id ?? "unassigned"} person={person} />
      ))}
    </ul>
  );
}

type SprintDaysProps = {
  sprint: { id: string; startDate: string; endDate: string };
  day: SprintDay;
  today: string;
  hrefFor: (day: string) => string;
};

/** Вкладка «По дням»: лента дней и кто что делал в выбранный. Время рисует сервер, как и везде. */
export function SprintDays({ sprint, day, today, hrefFor }: SprintDaysProps) {
  const headingId = `sprint-day-${sprint.id}`;
  return (
    <div className="flex flex-col gap-6">
      <DayStrip
        startDate={sprint.startDate}
        endDate={sprint.endDate}
        selected={day.date}
        today={today}
        hrefFor={hrefFor}
      />
      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        <h3 id={headingId} className="text-base font-semibold first-letter:uppercase">
          {formatFullDay(day.date)}
        </h3>
        {day.kind === "future" && <p className="text-sm text-muted-foreground">{t.futureNotice}</p>}
        <DayContent day={day} />
      </section>
    </div>
  );
}
