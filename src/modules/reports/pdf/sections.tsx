import { Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";

import { describeConversionPeriod } from "@/modules/metrics/describe-period";
import { fillTemplate } from "@/lib/fill-template";
import { formatHours, formatNumber, formatPercent, formatPoints } from "@/lib/format";
import messages from "@/messages/ru.json";
import { describeTask } from "@/modules/reports/describe-task";
import type { WeeklyReport } from "@/modules/reports/types";
import type { RoomResult } from "@/modules/rooms/types";
import { getTaskStatusLabel } from "@/modules/tasks/task-status";
import type { TaskListItem } from "@/modules/tasks/types";
import { getLoadLevel } from "@/modules/team/load";
import type { MemberLoad } from "@/modules/team/service";

import { PRINT_COLORS, styles } from "./print-theme";

// Разделы PDF. Тексты и форматы — те же, что на странице. Цвет только помогает: смысл всегда
// написан словами, поэтому чёрно-белая печать ничего не теряет.

const t = messages.Report;

/**
 * Заголовок не остаётся внизу листа один (minPresenceAhead — сколько места должно быть под ним).
 * react-pdf проверяет это, только если перед заголовком в том же блоке что-то есть, поэтому
 * разделы и группы — фрагменты, без своих View.
 */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Text style={styles.sectionTitle} minPresenceAhead={80}>
        {title}
      </Text>
      {children}
    </>
  );
}

const Muted = ({ children }: { children: string }) => <Text style={styles.muted}>{children}</Text>;

type TaskGroupProps = { title: string; tasks: TaskListItem[]; empty: string; color?: string };

function TaskGroup({ title, tasks, empty, color }: TaskGroupProps) {
  return (
    <>
      <Text
        style={color ? [styles.groupTitle, { color }] : styles.groupTitle}
        minPresenceAhead={44}
      >
        {tasks.length > 0 ? `${title} (${tasks.length})` : title}
      </Text>
      {tasks.length === 0 && <Muted>{empty}</Muted>}
      {tasks.map((task) => (
        <View key={task.id} style={styles.item} wrap={false}>
          <Text style={styles.strong}>{task.title}</Text>
          <Muted>{describeTask(task)}</Muted>
        </View>
      ))}
    </>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{formatNumber(value)}</Text>
      <Muted>{label}</Muted>
    </View>
  );
}

export function TasksSection({ tasks }: { tasks: WeeklyReport["tasks"] }) {
  const overdueColor = tasks.overdue.length > 0 ? PRINT_COLORS.destructive : undefined;
  return (
    <Section title={t.tasks.title}>
      <View style={styles.tiles} wrap={false}>
        {tasks.byStatus.map(({ status, count }) => (
          <Tile key={status} label={getTaskStatusLabel(status)} value={count} />
        ))}
        <Tile label={t.tasks.total} value={tasks.total} />
      </View>
      <TaskGroup
        title={t.tasks.overdue}
        tasks={tasks.overdue}
        empty={t.tasks.noOverdue}
        color={overdueColor}
      />
      <TaskGroup title={t.tasks.created} tasks={tasks.created} empty={t.tasks.noCreated} />
      <TaskGroup title={t.tasks.closed} tasks={tasks.closed} empty={t.tasks.noClosed} />
    </Section>
  );
}

const LEVEL_COLOR = {
  normal: PRINT_COLORS.success,
  attention: PRINT_COLORS.warning,
  overload: PRINT_COLORS.destructive,
  none: PRINT_COLORS.foreground,
};

function LoadRow({ member }: { member: MemberLoad }) {
  const level = getLoadLevel(member) ?? "none";
  return (
    <View style={styles.row} wrap={false}>
      <Text style={[styles.nameCell, styles.strong]}>{member.fullName}</Text>
      <Text style={styles.numberCell}>{formatHours(member.busyHours)}</Text>
      <Text style={styles.numberCell}>{formatHours(member.capacityHours)}</Text>
      <Text style={styles.numberCell}>{formatPercent(member.percent)}</Text>
      <Text style={[styles.cell, { color: LEVEL_COLOR[level] }]}>
        {messages.Team.levels[level]}
      </Text>
    </View>
  );
}

/** Таблица — отдельный блок: шапка (fixed) повторяется на каждом её листе. */
export function LoadSection({ load }: { load: MemberLoad[] }) {
  const { columns } = messages.Team;
  return (
    <Section title={t.load.title}>
      {load.length === 0 ? (
        <Muted>{t.load.empty}</Muted>
      ) : (
        <View>
          <View style={[styles.row, styles.headRow]} fixed>
            <Text style={styles.nameCell}>{columns.member}</Text>
            <Text style={styles.numberCell}>{columns.busy}</Text>
            <Text style={styles.numberCell}>{columns.capacity}</Text>
            <Text style={styles.numberCell}>{columns.percent}</Text>
            <Text style={styles.cell}>{columns.level}</Text>
          </View>
          {load.map((member) => (
            <LoadRow key={member.id} member={member} />
          ))}
        </View>
      )}
    </Section>
  );
}

export function MetricsSection({ trend }: { trend: WeeklyReport["conversion"] }) {
  return (
    <Section title={t.metrics.title}>
      {trend === null ? (
        <Muted>{t.metrics.empty}</Muted>
      ) : (
        <View wrap={false}>
          <Text>{messages.Dashboard.conversion}</Text>
          <Text style={styles.tileValue}>{formatPercent(trend.latest.value)}</Text>
          {trend.change !== null && <Text>{formatPoints(trend.change)}</Text>}
          <Muted>{describeConversionPeriod(trend)}</Muted>
        </View>
      )}
    </Section>
  );
}

function Decision({ decision }: { decision: RoomResult["decisions"][number] }) {
  const { taskTitle, text, hours } = decision;
  return (
    <>
      <Text style={styles.strong} minPresenceAhead={28}>
        {taskTitle}
      </Text>
      <Text style={hours === null ? styles.item : {}}>{text}</Text>
      {hours !== null && (
        <Text style={[styles.muted, styles.item]}>
          {fillTemplate(t.rooms.hours, { hours: formatHours(hours) })}
        </Text>
      )}
    </>
  );
}

function Room({ room }: { room: RoomResult }) {
  return (
    <>
      <Text style={styles.groupTitle} minPresenceAhead={48}>
        {room.title} · {messages.Rooms.types[room.type]}
      </Text>
      {room.decisions.map((decision) => (
        <Decision key={decision.taskId} decision={decision} />
      ))}
      {room.outcomes.map(({ kind, targetId, title }) => (
        <Text key={targetId}>
          {t.rooms.kinds[kind]}: {title}
        </Text>
      ))}
    </>
  );
}

export function RoomsSection({ rooms }: { rooms: RoomResult[] }) {
  return (
    <Section title={t.rooms.title}>
      {rooms.length === 0 && <Muted>{t.rooms.empty}</Muted>}
      {rooms.map((room) => (
        <Room key={room.id} room={room} />
      ))}
    </Section>
  );
}
