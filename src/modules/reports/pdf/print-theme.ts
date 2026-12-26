import { StyleSheet } from "@react-pdf/renderer";

/**
 * Цвета печати — светлая тема из src/app/globals.css. PDF не умеет читать CSS-переменные, поэтому
 * это единственное место в проекте, где цвета продублированы. Совпадение сверяет print-theme.test.ts.
 */
export const PRINT_COLORS = {
  foreground: "#334155",
  heading: "#0f172a",
  mutedForeground: "#64748b",
  muted: "#f1f5f9",
  border: "#e2e8f0",
  primary: "#2dd4bf",
  destructive: "#b91c1c",
  warning: "#92400e",
  success: "#166534",
} as const;

export const FONT_FAMILY = "Inter";

/**
 * Размеры — в пунктах (1/72 дюйма), отступы кратны 4. Высоту строки задаём везде, где меняется
 * размер шрифта: наследуется она в пунктах, и крупный текст налезал бы на соседний.
 */
export const styles = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingBottom: 56,
    paddingHorizontal: 40,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: PRINT_COLORS.foreground,
  },
  /**
   * Высота строки — здесь, а не у page и footer: с ней react-pdf не рисует нижнюю строку.
   * Размер шрифта повторён: без него высота считается от стандартных 18 пунктов.
   */
  body: { fontSize: 10, lineHeight: 1.4 },
  header: { paddingBottom: 12, borderBottomWidth: 2, borderBottomColor: PRINT_COLORS.primary },
  brand: { fontSize: 10, fontWeight: 600, color: PRINT_COLORS.heading },
  title: {
    marginTop: 4,
    fontSize: 20,
    lineHeight: 1.4,
    fontWeight: 600,
    color: PRINT_COLORS.heading,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: PRINT_COLORS.mutedForeground,
  },
  sectionTitle: {
    marginTop: 20,
    marginBottom: 8,
    fontSize: 14,
    lineHeight: 1.4,
    fontWeight: 600,
    color: PRINT_COLORS.heading,
  },
  groupTitle: { marginTop: 8, marginBottom: 4, fontWeight: 600, color: PRINT_COLORS.heading },
  item: { marginBottom: 8 },
  strong: { fontWeight: 600, color: PRINT_COLORS.heading },
  muted: { color: PRINT_COLORS.mutedForeground },
  tiles: { flexDirection: "row", gap: 8 },
  tile: {
    flexGrow: 1,
    flexBasis: 0,
    padding: 8,
    borderWidth: 1,
    borderColor: PRINT_COLORS.border,
    borderRadius: 4,
  },
  tileValue: { fontSize: 16, lineHeight: 1.4, fontWeight: 600, color: PRINT_COLORS.heading },
  row: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: PRINT_COLORS.border,
  },
  headRow: { backgroundColor: PRINT_COLORS.muted, fontSize: 9, color: PRINT_COLORS.foreground },
  nameCell: { flexGrow: 3, flexBasis: 0 },
  cell: { flexGrow: 2, flexBasis: 0 },
  numberCell: { flexGrow: 2, flexBasis: 0, textAlign: "right" },
});
