/** Ответ сервера кнопкам агента: текст для role="status" и была ли это ошибка. */
export type AgentStatusState = { message: string | null; isError: boolean };

export const INITIAL_AGENT_STATUS_STATE: AgentStatusState = { message: null, isError: false };
