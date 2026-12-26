# Как вносить изменения

## Запуск проекта

Нужны Node.js (LTS), pnpm и Docker.

1. Установи зависимости: `pnpm install`.
2. Скопируй `.env.example` в `.env.local`: в Windows `copy .env.example .env.local`, в macOS и Linux `cp .env.example .env.local`.
3. Впиши в `.env.local` два значения: `DEMO_PASSWORD` — общий пароль демо-пользователей (не короче 12 символов), и `NEXTAUTH_SECRET` — ключ для cookie входа. Как его создать, написано в `.env.example`.
4. Запусти базу и приложение:

```bash
pnpm db:up       # запустить локальный PostgreSQL
pnpm db:migrate  # создать таблицы
pnpm db:seed     # загрузить демо-проект «Кварта»
pnpm dev         # http://localhost:3000
```

Войти можно под любой почтой из `src/seed/demo-users.ts` с паролем `DEMO_PASSWORD`.

Остановить базу: `pnpm db:down`.

Docker Compose читает переменные из терминала или из файла `.env`, а `.env.local` не видит. Без настройки база поднимается со значениями по умолчанию, и они совпадают с `DATABASE_URL` из `.env.example`.

## Демо-данные и просмотр базы

- `pnpm db:seed` — загружает демо-проект «Кварта»: 5 участников и 11 задач. Можно запускать сколько угодно раз: прошлые демо-записи заменяются, дублей не будет, остальные данные не трогаются. Сроки задач считаются от дня запуска, поэтому со временем стоит перезапускать.
- `pnpm db:studio` — открывает таблицы в браузере (Drizzle Studio на `https://local.drizzle.studio`). Доступна только с твоего компьютера. Остановить: Ctrl+C.

## Изменение структуры базы

1. Поправь схему таблицы в `src/modules/<раздел>/schema.ts`.
2. `pnpm db:generate --name <что-изменилось>` — drizzle-kit создаст SQL-миграцию в `src/lib/db/migrations`. Прочитай её.
3. `pnpm db:migrate` — применить к локальной базе.
4. Закоммить схему и миграцию вместе. Готовые миграции руками не правим.

Почему так устроено — в [ADR 0001](docs/decisions/0001-drizzle-orm.md).

## Ветки

- `feat/...` — новая возможность
- `fix/...` — исправление ошибки
- `docs/...` — документация
- `chore/...` — настройки и обслуживание
- `ci/...` — CI

В `main` напрямую не коммитим, только через pull request.

## Коммиты

По [Conventional Commits](https://www.conventionalcommits.org/ru/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`. Один смысл — один коммит.

## Перед pull request

Должно пройти без ошибок:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Тесты с настоящей базой (`*.db.test.ts`) запускаются отдельно, при запущенной базе: `pnpm test:db`. Они работают в отдельной базе из `TEST_DATABASE_URL` (по умолчанию `copilot_test` на том же сервере), сами создают её и накатывают миграции. Твоя рабочая база и всё, что ты сделал в приложении руками, их не касается. Почему так — в [ADR 0004](docs/decisions/0004-test-database.md). В CI для них поднимается временная база.

Если менялись экраны, вход или права, запусти и сквозные тесты: `pnpm test:e2e` (подробнее — в [tests/e2e](tests/e2e/README.md)). CI проверяет всё это на каждый pull request.

Для нового экрана или компонента пройди [чек-лист доступности](docs/accessibility.md).
