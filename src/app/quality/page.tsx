import type { Metadata } from "next";
import type { EvalResults } from "@/lib/eval/results";
import type { SearchMethod } from "@/lib/search/methods";
import saved from "../../../eval/results.json";
import { Shell } from "../shell";

export const metadata: Metadata = {
  title: "Якість у цифрах — Право на праці",
  description: "Заміри точності, швидкості та вартості RAG-асистента",
};

const results: EvalResults = saved;

/** Метод, яким шукає чат. */
const CHAT_METHOD: SearchMethod = "vector";

const METHODS: [SearchMethod, string][] = [
  ["keywords-all", "Слова, мають збігтися всі"],
  ["keywords-any", "Слова, досить одного"],
  ["keywords-stem", "Початок слова + вага рідкісних"],
  ["vector", "Вектори (за змістом)"],
  ["hybrid", "Гібридний: слова + вектори"],
  ["vector-rerank", "Вектори + rerank"],
  ["hybrid-rerank", "Гібридний + rerank"],
];

const TYPES = [
  ["direct", "Словами закону"],
  ["everyday", "Як питають люди"],
  ["martial-law", "Відповідь змінює воєнний стан"],
] as const;

const number = (value: number, digits: number) =>
  value.toLocaleString("uk-UA", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (ms: number) => `${number(ms / 1000, ms < 1000 ? 2 : 1)} с`;
const date = (iso: string) => iso.split("-").reverse().join(".");

export default function Quality() {
  const { speed, answers, followUps } = results;
  const people = results.publicQuestions;
  const search = results.search[CHAT_METHOD];

  return (
    <Shell title="Якість у цифрах" nav={{ href: "/", label: "До чату" }}>
      <section className="chat-panel" aria-labelledby="quality-title">
        <div className="conversation">
          <div className="quality">
            <h1 id="quality-title">Якість у цифрах</h1>
            <p className="quality__intro">
              Асистента перевіряємо на 50 питаннях: для 43 відомо, яка стаття закону дає відповідь, а на 7
              наші закони не відповідають, і тут правильно відмовити.
            </p>

            <h2>Чат зараз</h2>
            <dl className="metrics">
              <Metric
                name="Попадання пошуку"
                value={search && percent(search.recallAt5)}
                note="Потрібна стаття є серед перших п'яти (Recall@5)"
                basis={search}
              />
              <Metric
                name="Місце в списку"
                value={search && number(search.mrr, 2)}
                note="MRR: 1 означає, що потрібна стаття завжди перша"
                basis={search}
              />
              <Metric
                name="Правильна цитата"
                value={answers && percent(answers.citedExpected / answers.answerable)}
                note="Відповідь посилається на потрібну статтю"
                basis={answers && { questions: answers.answerable, measuredAt: answers.measuredAt }}
              />
              <Metric
                name="Чесна відмова"
                value={answers && percent(answers.rightlyRefused / answers.unanswerable)}
                note={refusalNote(answers?.admittedGap)}
                basis={answers && { questions: answers.unanswerable, measuredAt: answers.measuredAt }}
              />
              <Metric
                name="Уточнювальні питання"
                value={followUps && percent(followUps.recallAfter)}
                note={
                  followUps
                    ? `Recall@5 з урахуванням розмови, без неї ${percent(followUps.recallBefore)}`
                    : "Чи знаходить статтю для «а якщо я на випробувальному?»"
                }
                basis={followUps}
              />
              <Metric
                name="Швидкість пошуку"
                value={speed && seconds(speed.search.median)}
                note={speed ? `Медіана. 95% запитів швидші за ${seconds(speed.search.p95)}` : "Медіана та 95-й процентиль"}
                basis={speed}
              />
              <Metric
                name="Уся відповідь"
                value={speed?.total && seconds(speed.total.median)}
                note={
                  speed?.total
                    ? `Медіана. 95% відповідей швидші за ${seconds(speed.total.p95)}`
                    : "Від питання до готової відповіді з цитатами"
                }
                basis={speed?.total && speed}
              />
              <Metric
                name="Вартість відповіді"
                value={answers && answers.meanCostUsd !== null && `$${number(answers.meanCostUsd, 5)}`}
                note={
                  answers
                    ? `У середньому ${number(answers.meanInputTokens, 0)} токенів на вході та ${number(answers.meanOutputTokens, 0)} на виході, ${answers.model}`
                    : "Середня ціна й токени Claude"
                }
                basis={answers && { questions: answers.answerable + answers.unanswerable, measuredAt: answers.measuredAt }}
              />
            </dl>

            <h2>Питання справжніх людей</h2>
            <p className="quality__copy">
              50 питань вище складено для цього проєкту. Ці 12 взято з ситуацій, про які люди запитали юристів на
              відкритому сайті, тому рахуємо їх окремо. На 4 із них наші закони не відповідають.
            </p>
            <dl className="metrics">
              <Metric
                name="Попадання пошуку"
                value={people && `${people.found} з ${people.answerable}`}
                note="Потрібна стаття є серед перших п'яти"
                basis={people && { questions: people.answerable, measuredAt: people.measuredAt }}
              />
              <Metric
                name="Правильна цитата"
                value={people && `${people.citedExpected} з ${people.answerable}`}
                note="Відповідь посилається на потрібну статтю"
                basis={people && { questions: people.answerable, measuredAt: people.measuredAt }}
              />
              <Metric
                name="Чесна відмова"
                value={people && `${people.rightlyRefused} з ${people.unanswerable}`}
                note={refusalNote(people?.admittedGap)}
                basis={people && { questions: people.unanswerable, measuredAt: people.measuredAt }}
              />
            </dl>

            <h2>Порівняння методів пошуку</h2>
            <p className="quality__copy">Усі методи відповідають на ті самі питання. Синім виділено той, що працює в чаті.</p>
            <div className="quality__scroll">
              <table className="methods">
                <thead>
                  <tr>
                    <th scope="col">Метод</th>
                    <th scope="col">Recall@5</th>
                    <th scope="col">MRR</th>
                  </tr>
                </thead>
                <tbody>
                  {METHODS.map(([method, label]) => {
                    const result = results.search[method];
                    const used = method === CHAT_METHOD;
                    return (
                      <tr key={method} className={used ? "methods__used" : undefined}>
                        <th scope="row">
                          {label}
                          {used && <small>працює в чаті</small>}
                        </th>
                        {result ? (
                          <>
                            <td><Bar share={result.recallAt5} /></td>
                            <td>{number(result.mrr, 2)}</td>
                          </>
                        ) : (
                          <td colSpan={2} className="unmeasured">Ще не заміряно</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {search && (
              <>
                <h2>За типами питань</h2>
                <p className="quality__copy">Recall@5 методу, який працює в чаті.</p>
                <table className="methods methods--types">
                  <thead>
                    <tr>
                      <th scope="col">Питання</th>
                      <th scope="col">Recall@5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TYPES.map(([type, label]) => {
                      const result = search.recallByType[type];
                      return (
                        result && (
                          <tr key={type} className="methods__used">
                            <th scope="row">
                              {label}
                              <small>питань: {result.questions}</small>
                            </th>
                            <td><Bar share={result.recallAt5} /></td>
                          </tr>
                        )
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}

            <p className="quality__footnote">
              Питань небагато, тож кожне важить близько 2%, і різниця в кілька відсотків може бути випадковою.
              Час міряємо разом із мережею, але без очікувань через ліміти API.
            </p>
          </div>
        </div>
      </section>
    </Shell>
  );
}

const refusalNote = (admittedGap = 0) =>
  admittedGap > 0
    ? `Визнає, що в законах відповіді немає. Ще ${admittedGap} — навів близьку норму, але сказав, що прямої відповіді немає`
    : "Визнає, що в законах відповіді немає";

interface MetricProps {
  name: string;
  value: string | false | null | undefined;
  note: string;
  basis: { questions: number; measuredAt: string } | null | undefined;
}

function Metric({ name, value, note, basis }: MetricProps) {
  return (
    <div className="metric">
      <dt>{name}</dt>
      <dd className={value ? "metric__value" : "metric__value unmeasured"}>{value || "Ще не заміряно"}</dd>
      <dd className="metric__note">{note}</dd>
      {value && basis && (
        <dd className="metric__basis">Питань: {basis.questions} · {date(basis.measuredAt)}</dd>
      )}
    </div>
  );
}

function Bar({ share }: { share: number }) {
  return (
    <span className="bar">
      <span className="bar__track" aria-hidden="true">
        <span style={{ width: percent(share) }} />
      </span>
      <span className="bar__value">{percent(share)}</span>
    </span>
  );
}
