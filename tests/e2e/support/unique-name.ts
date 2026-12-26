import { randomUUID } from "node:crypto";

/** Своё название у каждой записи: тесты идут одновременно и не должны путать чужие данные. */
export function uniqueName(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}
