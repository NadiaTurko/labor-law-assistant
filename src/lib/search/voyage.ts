export const EMBEDDING_MODEL = "voyage-4";
/** Має збігатися з vector(1024) у схемі бази. */
export const EMBEDDING_DIMENSIONS = 1024;
export const RERANK_MODEL = "rerank-3";

const BASE_URL = "https://api.voyageai.com/v1";

export interface VoyageOptions {
  apiKey?: string;
  /** Чат ставить 1: людина не чекатиме хвилину, доки мине ліміт. */
  maxAttempts?: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (status: number, waitMs: number) => void;
}

export class VoyageError extends Error {
  constructor(
    readonly status: number,
    details: string,
  ) {
    super(`Voyage відповів ${status}: ${details}`);
  }
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function post<T>(path: string, body: object, options: VoyageOptions): Promise<T> {
  const { apiKey = process.env.VOYAGE_API_KEY, maxAttempts = 6, sleep = defaultSleep, onRetry } = options;
  const request = options.fetch ?? fetch;
  if (!apiKey) throw new Error("Не задано VOYAGE_API_KEY. Впишіть ключ у .env.local.");

  for (let attempt = 1; ; attempt++) {
    const response = await request(`${BASE_URL}/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      // Краще помилка, ніж мовчки обрізана стаття.
      body: JSON.stringify({ ...body, truncation: false }),
    });
    if (response.ok) return (await response.json()) as T;

    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= maxAttempts) {
      throw new VoyageError(response.status, (await response.text()).slice(0, 300));
    }
    // Ліміти Voyage рахуються за хвилину, тому після 429 чекаємо цілу хвилину.
    const waitMs = response.status === 429 ? 60_000 : 1000 * 2 ** attempt;
    onRetry?.(response.status, waitMs);
    await sleep(waitMs);
  }
}

export interface EmbedOptions extends VoyageOptions {
  /** Voyage додає до питань і документів різні підказки, тож тип впливає на якість пошуку. */
  inputType: "query" | "document";
}

export interface EmbedResult {
  embeddings: number[][];
  tokens: number;
}

export async function embed(input: string[], options: EmbedOptions): Promise<EmbedResult> {
  const { data, usage } = await post<{
    data: { index: number; embedding: number[] }[];
    usage: { total_tokens: number };
  }>(
    "embeddings",
    { input, model: EMBEDDING_MODEL, input_type: options.inputType, output_dimension: EMBEDDING_DIMENSIONS },
    options,
  );
  const embeddings = [...data].sort((a, b) => a.index - b.index).map((item) => item.embedding);
  if (embeddings.length !== input.length) {
    throw new Error(`Voyage повернув ${embeddings.length} векторів замість ${input.length}.`);
  }
  return { embeddings, tokens: usage.total_tokens };
}

/** Повертає індекси документів від найдоречнішого до найменш доречного. */
export async function rerank(query: string, documents: string[], options: VoyageOptions = {}): Promise<number[]> {
  if (documents.length === 0) return [];
  const { data } = await post<{ data: { index: number; relevance_score: number }[] }>(
    "rerank",
    { query, documents, model: RERANK_MODEL },
    options,
  );
  return [...data].sort((a, b) => b.relevance_score - a.relevance_score).map((item) => item.index);
}
