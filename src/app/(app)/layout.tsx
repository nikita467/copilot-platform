import { AppShell } from "@/components/shared/app-shell/app-shell";

// Общий каркас (меню и шапка) для всех разделов. Скобки (app) не попадают в адрес.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
