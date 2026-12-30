# Ukrainian Labour Law Assistant

[![CI](https://github.com/NadiaTurko/labor-law-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/NadiaTurko/labor-law-assistant/actions/workflows/ci.yml)

A RAG assistant that answers everyday questions about Ukrainian labour law. It covers the Labour Code and the wartime labour law (No. 2136-IX). Every answer cites the exact article, and when these laws have no answer, the assistant says so instead of guessing.

**[Try the live demo](https://labor-law-assistant-rose.vercel.app)** (in Ukrainian, 10 questions per visitor per day)

![Start screen of the chat](docs/chat.png)

- **Retrieval chosen by measurement.** On 43 test questions, vector search finds the right article in the top five 95% of the time (MRR 0.85). Hybrid search scored lower, 86%, so it was not adopted.
- **No citation, no answer.** Claude must quote the law through the Citations API. A reply without a citation is shown as a refusal.
- **Follow-up questions.** "And if I'm on probation?" is rewritten into a full question before the search.
- **Versioned law.** A new revision closes outdated passages and keeps the old ones. Wartime suspensions stay in the text, because they change the answer.
- **Safe to publish.** Per-visitor limits, a daily budget and hashed IP addresses.

**Stack:** TypeScript, Next.js, Postgres with pgvector (Supabase), Voyage embeddings, Claude API. No LangChain.

All scores above and below were measured on the Labour Code alone, before the wartime law was added. The 50 test questions were drafted with Claude's help, so the score may be optimistic. A separate set of 12 is based on situations real people asked lawyers about on a public site; it was fixed before any search was run on it and has not been scored yet. In the first full run with Claude Haiku 5.5, 41 of 43 answers cited the right article, at about $0.001 per answer. The weak spot is refusing: only 4 of 7 questions outside the Code were declined. Speed has not been measured yet.

This is a learning project, not legal advice. The rest of this README is in Ukrainian.

---

# Асистент з трудового законодавства України

RAG-застосунок: людина питає «Скільки днів відпустки мені належить?», а бот відповідає з посиланням на конкретну статтю або чесно каже, що в законах цього немає.

> Це навчальний проєкт, а не юридична консультація.

## Стан

- [x] Парсер КЗпП за статтями, схема бази, завантаження з версіями редакцій
- [x] Скрипти для embeddings (voyage-4) і векторного пошуку
- [x] 50 тестових питань і замір пошуку за словами
- [x] Замір векторного пошуку
- [x] Чат із цитатами на Claude API
- [x] Замір відповідей чату: 95% правильних цитат, 57% правильних відмов
- [ ] Замір уточнень і швидкості: код готовий, чекає запуску
- [x] Уточнювальні питання, оцінки відповідей, ліміти для публічного демо
- [x] Сторінка із замірами на сайті
- [x] Гібридний пошук: заміряно, гірший за вектори
- [ ] Rerank: код готовий, чекає заміру
- [x] [Публічне демо](https://labor-law-assistant-rose.vercel.app) на Vercel
- [x] Закон № 2136-IX про трудові відносини під час воєнного стану
- [ ] Замір із двома законами й на питаннях справжніх людей: код готовий, чекає запуску
- [ ] Закон «Про відпустки», автооновлення

## Як це працює

```
zakon.rada.gov.ua → fetch → parse → chunk → Postgres (+ pgvector) → embed → search → chat
```

| Крок | Код | Що робить |
|---|---|---|
| fetch | `scripts/fetch-law.ts` | зберігає сторінку «Текст для друку» |
| parse | `src/lib/laws/parse.ts` | ділить закон на статті, відсіює виключені |
| chunk | `src/lib/laws/chunk.ts` | ділить довгі статті між абзацами, до 2000 символів |
| load | `src/lib/db/load.ts` | додає нові фрагменти й закриває застарілі |
| embed | `src/lib/search/embed-chunks.ts` | рахує вектори лише для нових фрагментів |
| search | `src/lib/search/methods.ts` | усі методи пошуку; чат поки бере вектори |
| guard | `src/lib/chat/guard.ts` | ліміти на відвідувача, на сайт і денний бюджет |
| follow-up | `src/lib/chat/follow-up.ts` | переписує уточнення на самостійне питання |
| chat | `src/lib/chat/answer.ts` | відповідь Claude з цитатами або відмова |

### Рішення, які варто знати

- **Немає цитати — немає відповіді.** Якщо Claude не послався на жодну статтю, чат показує відмову, а не текст моделі.
- **Цитата вказує на абзац.** Кожен фрагмент передаємо окремим документом, а кожен його абзац окремим блоком, тож посилання веде до конкретної статті.
- **Уточнення спершу стає повним питанням.** «А якщо я на випробувальному?» без контексту нічого не знаходить, тому Claude переписує його за трьома останніми питаннями. Чат показує, як зрозумів, щоб помилку було видно.
- **Два закони, одна відповідь.** Під час воєнного стану закон № 2136-IX важливіший за КЗпП, тому чат бачить назву закону біля кожного фрагмента, а під відповіддю стоїть і стаття, і закон. До п'яти найближчих фрагментів чат завжди додає два найближчі із закону про воєнний стан (`searchForChat`): стаття Кодексу на ту саму тему зазвичай ближча до питання й витісняла його.
- **Неповну відповідь видно.** Якщо прямої відповіді немає, але є близька норма, чат каже про це окремим рядком. У замірі такі випадки рахуємо окремо від відмов.
- **Дата воєнного стану** зберігається в `MARTIAL_LAW_UNTIL`. Після кожного продовження її треба оновити.
- **Одна стаття = один фрагмент.** Довгі статті діляться лише між абзацами. Якщо межа припадає на перелік, його вступ повторюється, щоб «4) прогулу» не лишилося без «може бути розірваний лише у випадках».
- **Примітки Ради бувають двох видів.** Історія змін іде в окреме поле `notes`, бо засмічує пошук. А «У період дії воєнного стану не застосовуються норми…» та рішення Конституційного Суду лишаються в тексті, бо змінюють відповідь.
- **Старі редакції не видаляються.** Змінений фрагмент закривається через `valid_to`, а незмінені зберігають свої embeddings.
- **Немає індексу для векторів.** На кількох сотнях рядків точний перебір швидкий і нічого не пропускає.
- **Українська в Postgres** працює через конфігурацію `simple`, без відмінків. Це обмеження перевіримо на замірах.

## Запуск

Потрібні Node.js 22 або новіший (`node -v`; версія 20 уже не отримує оновлень безпеки) і Postgres з pgvector. У Supabase беріть рядок **Session pooler** (Connect → Session pooler), його адреса містить `pooler.supabase.com`. З «Direct connection» часто буває помилка `ENOTFOUND`. Або запустіть базу локально:

```bash
docker run -d --name labor-law-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=labor_law pgvector/pgvector:pg17
```

```bash
npm install
cp .env.example .env.local   # впишіть DATABASE_URL, VOYAGE_API_KEY, ANTHROPIC_API_KEY

# збережіть сторінки законів у data/raw/, див. нижче
npm run laws:parse                   # КЗпП → data/parsed/kzpp.json
npm run laws:parse -- martial-law    # закон № 2136-IX
npm run db:migrate
npm run db:load
npm run db:load -- martial-law
npm run db:embed             # вектори; якщо перервали, запустіть ще раз

npm run search -- "скільки днів відпустки мені належить"

npm run dev                  # http://localhost:3000
```

**Де взяти закони.** Відкрийте текст для друку [КЗпП](https://zakon.rada.gov.ua/laws/show/322-08/print) і [закону № 2136-IX](https://zakon.rada.gov.ua/laws/show/2136-20/print) у браузері, натисніть Cmd+S (Ctrl+S), виберіть «лише HTML» і збережіть як `data/raw/kzpp.html` і `data/raw/martial-law.html`. Команда `npm run laws:fetch` робить те саме автоматично, але сайт Ради може відхилити скрипт захистом від ботів. Для автооновлення доведеться знайти дозволене джерело, найперше перевірити портал відкритих даних Ради.

## Замір якості

У `eval/questions.json` 50 питань: 43 із правильними статтями та дослівним уривком із них і 7, на які наші закони не відповідають (для перевірки відмов чату). Перед заміром скрипт звіряє, що кожен уривок досі є в чинному тексті.

```bash
npm run eval -- keywords-stem vector hybrid      # кілька методів одразу
npm run eval -- vector-rerank hybrid-rerank      # повільно без картки у Voyage
npm run eval:answers       # відповіді чату: точність цитат, чесні відмови, токени й ціна
npm run eval:answers -- 44 46   # лише показати відповіді на ці питання, без запису
npm run eval:public        # 12 питань справжніх людей, рахуємо окремо
npm run eval:followups     # уточнювальні питання: пошук без контексту розмови і з ним
npm run eval:speed         # медіана і p95 пошуку та всієї відповіді на 20 питаннях
```

Кожна команда записує результат у `eval/results.json`, а сторінка `/quality` показує його на сайті. Щоб числа з'явилися в репозиторії, закомітьте цей файл. Чого ще не міряли, там позначено «Ще не заміряно».

**Питання справжніх людей** лежать окремо, в `eval/public-questions.json`. Ми взяли 12 ситуацій, про які люди запитали юристів на [uristy.ua](https://uristy.ua/ua/questions/labour-law) у грудні 2026 року: найновіші, без повторів, скарг і питань про кілька тем одразу. Кожне переказано коротко, без особистих даних, з посиланням на джерело. 8 мають відповідь у наших законах, 4 ні. Набір зафіксовано до першого пошуку на ньому.

**Номери статей** у наборах: `40` — це КЗпП, `martial-law:12` — закон № 2136-IX. Коли додали другий закон, у 7 із 50 питань правильною стала ще й стаття з нього (10, 14, 23 і 40–43, поле `wartimeArticle`), бо вона прямо відповідає на питання. Досить знайти будь-яку з двох. Нову статтю пошук знаходить і там, де стару пропускав (питання 14), тож пряме порівняння зі старими числами трохи на користь нових.

Усі числа нижче отримано, коли в базі був лише КЗпП.

Швидкість міряємо так, як працює чат: питання одне за одним, з мережею. Очікування через ліміти API у час не входять, бо вони говорять про тариф, а не про систему. Без `ANTHROPIC_API_KEY` скрипт міряє лише пошук.

| Метод | Recall@5 | MRR |
|---|---|---|
| Слова, мають збігтися всі | 5% | 0,05 |
| Слова, досить одного | 28% | 0,21 |
| Початок слова + вага рідкісних слів | 65% | 0,46 |
| **Вектори, voyage-4** | **95%** | **0,85** |
| Гібридний: слова + вектори (RRF) | 86% | 0,66 |
| Вектори + rerank-3 | ще не міряли | |
| Гібридний + rerank-3 | ще не міряли | |

За типами питань, Recall@5:

| Питання | Слова, досить одного | Вектори |
|---|---|---|
| Словами закону (12) | 50% | 100% |
| Як питають люди (27) | 19% | 93% |
| Відповідь змінює воєнний стан (4) | 25% | 100% |

Вектори промахнулися двічі:

- **«Чи можуть мене звільнити, поки я на лікарняному?»** Потрібна норма захована в останній частині довгої статті 40.
- **«Скільки грошей мають виплатити при скороченні?»** Стаття 44 не вживає слова «скорочення», а посилається на «пункт 1 статті 40».

**Гібридний пошук погіршив результат**, тому чат працює на чистих векторах. RRF дає обом спискам однакову вагу, а слова тут значно слабші: вони не виправили жодного з двох промахів векторів і додали чотири нові. Наприклад, на «Чи буде вихідний на День Незалежності?» статті зі словом «вихідний» витіснили потрібну статтю 73 про святкові дні.

Третій рядок таблиці обійшовся без жодної моделі: «відпустки» й «відпустка» зведено до «відпус», а рідкісним словам надано більшу вагу. Довжину початку слова (5, 6 або 7 літер) порівняно на цих самих питаннях; Recall@5 щоразу був 65%, тож узято середнє значення.

Відповіді Voyage зберігаються в `data/cache/`, тож перерваний замір можна просто запустити знову.

Recall@5 показує, як часто потрібна стаття потрапляє в перші п'ять фрагментів, а MRR — наскільки високо вона стоїть.

### Відповіді чату

Перший повний замір, 30.12.2026, Claude Haiku 5.5:

| Що міряємо | Результат |
|---|---|
| Цитує правильну статтю | 41 з 43 (95%) |
| Даремно відмовив | 1 з 43 (2%) |
| Чесно відмовив | 4 з 7 (57%) |
| Токени на відповідь | 3552 на вході, 1338 на виході |
| Вартість відповіді | $0.00102 |

Обидві помилки в цитатах успадковані від пошуку: це ті самі два питання, на яких промахнулися вектори. Слабше місце — відмови: на три питання поза Кодексом чат відповів, спираючись на суміжні статті.

## Слабкі відповіді

Під кожною відповіддю є кнопки «Корисно» і «Не корисно». Команда показує відповіді, які не допомогли, разом зі знайденими статтями:

```bash
npm run feedback
```

Такі питання варто додавати в `eval/questions.json`: так набір росте з реальних помилок.

## Публічне демо

Перед публікацією застосуйте міграції (`npm run db:migrate`): без них лічильники лімітів не працюють, і сайт не відповідатиме.

1. **Claude.** У [Console](https://platform.claude.com/settings/workspaces) створіть окремий workspace, задайте в Spend limits місячний ліміт і створіть у ньому ключ для демо.
2. **База.** У Supabase натисніть Connect і скопіюйте рядок **Transaction pooler** (порт 6543). Допишіть у кінець `?sslmode=no-verify`, щоб з'єднання було зашифроване.
3. **Vercel.** На [vercel.com/new](https://vercel.com/new) увійдіть через GitHub, виберіть цей репозиторій і додайте змінні `DATABASE_URL`, `VOYAGE_API_KEY`, `ANTHROPIC_API_KEY`, а для кращих відповідей `ANTHROPIC_MODEL=claude-sonnet-5-6`. Натисніть Deploy.
4. **Регіон.** У налаштуваннях проєкту Vercel (Functions) виберіть регіон, найближчий до бази, і зробіть Redeploy.

Ліміти: 5 питань за хвилину і 10 на день для відвідувача, 40 на день для сайту. Денний бюджет Claude — $1, його змінює `DAILY_BUDGET_USD`. IP-адресу не зберігаємо, лише хеш, який щодня інший. Під час розробки (`npm run dev`) ліміти вимкнено.

Безкоштовний проєкт Supabase [зупиняється після тижня майже без запитів](https://supabase.com/docs/guides/platform/free-project-pausing). Перед співбесідою відкрийте демо й поставте питання; якщо база спить, натисніть Resume project.

## Перевірки

GitHub запускає їх сам на кожен push у `main` і на кожен pull request.

```bash
npm test
npm run typecheck
npm run lint
```

Тест бази запускається, лише якщо задати `TEST_DATABASE_URL`. Він створює окрему базу й видаляє її після себе:

```bash
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm test
```
