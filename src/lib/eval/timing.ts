const LIMIT_WAIT_MS = 60_000;
const MAX_ATTEMPTS = 6;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Помилки Voyage і Anthropic мають поле status. Повторювати варто лише ліміти та збої сервера. */
function isRetryable(error: unknown): boolean {
  const status = error instanceof Error && "status" in error ? error.status : undefined;
  return typeof status === "number" && (status === 429 || status >= 500);
}

/**
 * Час самої лише вдалої спроби. Очікування через ліміти безкоштовного тарифу сюди не входить,
 * бо воно говорить про тариф, а не про швидкість системи.
 */
export async function timed<T>(
  run: () => Promise<T>,
  { onWait, sleep = defaultSleep }: { onWait?: () => void; sleep?: (ms: number) => Promise<void> } = {},
): Promise<{ value: T; ms: number }> {
  for (let attempt = 1; ; attempt++) {
    const startedAt = performance.now();
    try {
      const value = await run();
      return { value, ms: performance.now() - startedAt };
    } catch (error) {
      if (!isRetryable(error) || attempt >= MAX_ATTEMPTS) throw error;
      onWait?.();
      await sleep(LIMIT_WAIT_MS);
    }
  }
}
