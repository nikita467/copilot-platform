// Все таблицы в одном месте — для клиента базы (типизированные запросы).
// Сами таблицы описаны в своих разделах: src/modules/<раздел>/schema.ts.
export * from "@/modules/agents/schema";
export * from "@/modules/ai-services/schema";
export * from "@/modules/audit/schema";
export * from "@/modules/knowledge/schema";
export * from "@/modules/login-throttle/schema";
export * from "@/modules/metrics/schema";
export * from "@/modules/notifications/schema";
export * from "@/modules/proposals/schema";
export * from "@/modules/rooms/schema";
export * from "@/modules/sprints/schema";
export * from "@/modules/tasks/schema";
export * from "@/modules/team/schema";
export * from "@/modules/users/schema";
