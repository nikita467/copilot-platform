// Выполняется до отрисовки страницы и применяет сохранённую тему, чтобы не было «мигания».
// По умолчанию тёмная: класс .dark уже стоит на <html>. Ключ "theme" совпадает с src/lib/theme.ts.
(function () {
  try {
    if (localStorage.getItem("theme") === "light") {
      document.documentElement.classList.remove("dark");
    }
  } catch {
    // localStorage недоступен (например, запрещён в браузере) — остаёмся на тёмной теме.
  }
})();
