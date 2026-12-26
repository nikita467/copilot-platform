import type { AuditFields, AuditLogRow } from "@/modules/audit/schema";

/** Что нужно, чтобы записать событие. Время ставит база. */
export type AuditEventInput = {
  actorType: AuditLogRow["actorType"];
  /** Человек, который сделал изменение или подтвердил действие ассистента. */
  actorMemberId: string;
  /** Агент, который предложил действие. Только для событий ассистента. */
  agentId?: string | null;
  action: AuditLogRow["action"];
  entityType: AuditLogRow["entityType"];
  entityId: string;
  /** Состояние до изменения. Для created и run — null. */
  before: AuditFields | null;
  /** Состояние после изменения. Для deleted — null. */
  after: AuditFields | null;
};

/** Событие из журнала вместе с именем человека. */
export type AuditEvent = AuditLogRow & { actorName: string };
