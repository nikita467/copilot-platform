import type { Metadata } from "next";
import { Inter } from "next/font/google";

import messages from "@/messages/ru.json";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: {
    default: messages.Metadata.title,
    template: `%s · ${messages.Metadata.title}`,
  },
  description: messages.Metadata.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Класс dark — тема по умолчанию. theme-init.js снимает его до отрисовки,
  // если пользователь раньше выбрал светлую; поэтому suppressHydrationWarning.
  return (
    <html
      lang="ru"
      className={`dark ${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Скрипт нарочно синхронный: он должен выполниться до первой отрисовки. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
