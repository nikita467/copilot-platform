/** Инициалы для аватара: первые буквы двух первых слов имени, заглавные. «Никита Кузнецов» → «НК». */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toLocaleUpperCase("ru-RU"))
    .join("");
}
