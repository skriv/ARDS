# ARDS — Agentic Ready Design System

Плагин Claude Code, который подключается к существующему React-проекту и даёт дизайнеру или PM менять интерфейс компонентами [HeroUI v3](https://heroui.com), не трогая бизнес-логику. На каждое изменение пишется **контракт**; работа разработчика потом проверяется по этому контракту, стейт за стейтом.

## Как это работает

1. **Дизайнер** делает форк, запускает `/ards-init`, затем просит: «замени кнопку Save на компонент из HeroUI». `/ards-design` меняет код, пишет контракт, превью стейтов и эталонные скриншоты, открывает pull request.
2. **Разработчик** видит в PR, что изменено, что зафиксировано и какие слоты ему нужно подключить (`onPress`, `isPending`…), и привязывает логику.
3. **`/ards-code-review`** проходит по контракту: компонент и зафиксированные пропсы, слоты, правила «не ломать HeroUI», замок темы, каждый стейт на каждом вьюпорте в настоящем браузере. Итог — PASS или FAIL с причинами. Мерж решает человек.
4. **`/ards-record`** снимает короткое видео: все стейты рядом, потом элемент на реальном экране.

Тему (файлы из `themePaths`) меняет только дизайнер: разработчику правку блокирует хук, а ревью сверяет хэши файлов темы и авторов коммитов.

## Требования к проекту

| Что | Версия | Откуда |
| --- | --- | --- |
| React | 19+ | требование HeroUI v3 ([quick start](https://heroui.com/en/docs/react/getting-started/quick-start)) |
| Tailwind CSS | v4 | там же |
| Сборщик | Vite | ограничение этой версии ARDS (страница превью) |
| Node.js | 22+ | требование MCP-сервера HeroUI ([docs](https://heroui.com/en/docs/react/getting-started/mcp-server)) |
| `agent-browser` | 0.44 проверено | рендер стейтов; использует установленный Chrome |
| `ffmpeg` | любой с libx264 | только для `/ards-record` |

## Установка

```bash
claude --plugin-dir /path/to/ARDS
```

Затем в проекте: `/ards-init`.

## Что появляется в проекте

```
.ards/
  config.json            порт, вьюпорты, пути темы, список дизайнеров
  local.json             роль на этой машине (не коммитится)
  contracts/<id>.contract.json
  previews/<id>.preview.tsx     реальный компонент в каждом стейте
  baselines/<id>/<state>@<viewport>.png, a11y.json
  theme.lock.json        хэши файлов темы
  reports/, recordings/, tmp/   (не коммитятся)
ards.html                dev-страница превью; в продакшн-сборку не попадает
DESIGN.md                визуальный гайд HeroUI, обновляется вместе с темой
```

Формат контракта: [skills/ards-design/references/contract.md](skills/ards-design/references/contract.md), схема: [schema/contract.schema.json](schema/contract.schema.json).

## Скрипты (запускаются из корня проекта)

| Скрипт | Что делает |
| --- | --- |
| `scripts/init-project.mjs [--write --role designer\|developer]` | диагностика стека и создание `.ards/` |
| `scripts/validate-contract.mjs [id] [--require-baselines]` | контракт против схемы и правил |
| `scripts/static-check.mjs [id] [--phase design\|review]` | код против контракта, без запуска |
| `scripts/render-states.mjs [id] [--update]` | стейты в браузере; `--update` сохраняет эталоны (только дизайнер) |
| `scripts/review.mjs [id] [--static-only]` | всё ревью целиком, отчёт в `.ards/reports/review.md` |
| `scripts/theme-lock.mjs [--update]` | замок темы (обновляет только дизайнер) |
| `scripts/record-states.mjs <id>` | видео в `.ards/recordings/<id>.mp4` |

## Демо

`demo/` — Vite + React 19 + Tailwind v4. История веток повторяет рабочий процесс:

| Ветка | Что в ней |
| --- | --- |
| `main` | итог: всё перечисленное ниже; исходное состояние демо с самописными элементами — коммит `c8629d0` |
| `design/save-button` | дизайнер: кнопка Save → HeroUI `Button`, контракт `settings-save-button` |
| `dev/save-button-logic` | разработчик: привязка `saveSettings()`; ревью PASS |
| `design/accent-violet` | дизайнер: смена акцентного цвета, контракт `theme-accent-violet` |

Попробовать: `cd demo && pnpm install && node ../scripts/review.mjs`.

## Ограничения этой версии

- Только Vite; для Next.js нужна своя страница превью.
- Роль хранится в локальном файле, поэтому хук защищает от случайной правки, а не от намеренной. Настоящая граница — проверки в ревью (хэши темы, авторы коммитов из `designers`) и, при желании, `CODEOWNERS`.
- Рендер-проверка покрывает один элемент на контракт и стейты, достижимые пропсами, наведением, фокусом и нажатием. Многошаговые сценарии (диалог, форма целиком) пока проверяются только статически и на видео.
- Сравнение скриншотов зависит от шрифтов машины: эталоны и проверку стоит снимать в одинаковом окружении. Порог — `diffThreshold` в `.ards/config.json` (по умолчанию 0,2% пикселей).
- Вердикт ревью — рекомендация. Мерж и публикация комментариев в PR остаются за человеком.
