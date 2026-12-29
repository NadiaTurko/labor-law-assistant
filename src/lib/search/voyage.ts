export const EMBEDDING_MODEL = "voyage-4";
/** Має збігатися з vector(1024) у схемі бази. */
export const EMBEDDING_DIMENSIONS = 1024;

const URL = "https://api.voyageai.com/v1/embeddings";

export interface EmbedOptions {
  /** Voyage додає до питань і документів різні підказки, тож тип впливає на якість пошуку. */
  inputType: "query" | "document";
  apiKey?: string;
  /** Чат ставить 1: людина не чекатиме хвилину, доки мине ліміт. */
  maxAttempts?: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (status: number, waitMs: number) => void;
}

export interface EmbedResult {
  embeddings: number[][];
  tokens: number;
}

export class VoyageError extends Error {
  constructor(
    readonly status: number,
    details: string,
  ) {
    super(`Voyage відповів ${status}: ${details}`);
  }
}

interface VoyageResponse {
  data: { index: number; embedding: number[] }[];
  usage: { total_tokens: number };
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function embed(input: string[], options: EmbedOptions): Promise<EmbedResult> {
  const { inputType, apiKey = process.env.VOYAGE_API_KEY, maxAttempts = 6, sleep = defaultSleep, onRetry } = options;
  const request = options.fetch ?? fetch;
  if (!apiKey) throw new Error("Не задано VOYAGE_API_KEY. Впишіть ключ у .env.local.");

  for (let attempt = 1; ; attempt++) {
    const response = await request(URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        model: EMBEDDING_MODEL,
        input_type: inputType,
        output_dimension: EMBEDDING_DIMENSIONS,
        // Краще помилка, ніж мовчки обрізана стаття.
        truncation: false,
      }),
    });

    if (response.ok) {
      const { data, usage } = (await response.json()) as VoyageResponse;
      const embeddings = [...data].sort((a, b) => a.index - b.index).map((item) => item.embedding);
      if (embeddings.length !== input.length) {
        throw new Error(`Voyage повернув ${embeddings.length} векторів замість ${input.length}.`);
      }
      return { embeddings, tokens: usage.total_tokens };
    }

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
