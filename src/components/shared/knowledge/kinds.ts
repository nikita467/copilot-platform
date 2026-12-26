import { BookOpenIcon, BotIcon, ListTodoIcon, type LucideIcon } from "lucide-react";

import type { LinkTarget, LinkTargetKind } from "@/modules/knowledge/types";

/** Иконка каждого вида объектов и раздел, где лежит его страница. */
export const KINDS: Record<LinkTargetKind, { icon: LucideIcon; path: string }> = {
  entry: { icon: BookOpenIcon, path: "/knowledge" },
  task: { icon: ListTodoIcon, path: "/tasks" },
  agent: { icon: BotIcon, path: "/agents" },
};

export const getObjectHref = ({ kind, id }: LinkTarget) => `${KINDS[kind].path}/${id}`;
