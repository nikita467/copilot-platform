import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Шрифты PDF читаются с диска по пути, поэтому сборщик сам их не находит.
  outputFileTracingIncludes: {
    "/api/reports/weekly": ["./src/modules/reports/pdf/fonts/*.ttf"],
  },
  // Главная пока ведёт на дашборд. Редирект временный: потом здесь может появиться своя страница.
  async redirects() {
    return [
      { source: "/", destination: "/dashboard", permanent: false },
      // Страницы уведомлений больше нет (ADR 0027). Параметр ?proposal=… из старых ссылок сохранится.
      { source: "/notifications", destination: "/dashboard", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
