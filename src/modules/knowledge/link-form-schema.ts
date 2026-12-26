import { z } from "zod";

import messages from "@/messages/ru.json";
import {
  KNOWLEDGE_LINK_TYPES,
  LINK_TARGET_KINDS,
  type KnowledgeLinkType,
  type LinkTarget,
} from "@/modules/knowledge/types";

// Проверка формы «Добавить связь». Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Knowledge.links.errors;

export type LinkInput = { type: KnowledgeLinkType; target: LinkTarget };
export type LinkFieldErrors = { type?: string; target?: string };

/** Вид и id одной строкой, чтобы выбирать из одного списка: «task:<uuid>». */
export const toTargetValue = ({ kind, id }: LinkTarget) => `${kind}:${id}`;

const typeSchema = z.enum(KNOWLEDGE_LINK_TYPES);
const targetSchema = z
  .string()
  .transform((value) => {
    const [kind, id, ...rest] = value.split(":");
    return rest.length === 0 ? { kind, id } : null;
  })
  .pipe(z.object({ kind: z.enum(LINK_TARGET_KINDS), id: z.uuid() }));

type ParseResult =
  { success: true; data: LinkInput } | { success: false; fieldErrors: LinkFieldErrors };

export function parseLinkForm(values: { type: unknown; target: unknown }): ParseResult {
  const type = typeSchema.safeParse(values.type);
  const target = targetSchema.safeParse(values.target);
  if (type.success && target.success) {
    return { success: true, data: { type: type.data, target: target.data } };
  }
  return {
    success: false,
    fieldErrors: {
      ...(!type.success && { type: e.type }),
      ...(!target.success && { target: e.target }),
    },
  };
}
