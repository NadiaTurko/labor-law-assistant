import { withDb } from "../src/lib/db/client";
import { embedPendingChunks } from "../src/lib/search/embed-chunks";
import { embed, EMBEDDING_MODEL } from "../src/lib/search/voyage";

const { embedded, tokens } = await withDb((db) =>
  embedPendingChunks(
    db,
    (texts) =>
      embed(texts, {
        inputType: "document",
        onRetry: (status, waitMs) => console.log(`Voyage відповів ${status}, чекаю ${waitMs / 1000} с…`),
      }),
    (done, total) => console.log(`${done} з ${total}`),
  ),
);
console.log(embedded === 0 ? "Усі фрагменти вже мають вектори" : `Готово: ${embedded} векторів ${EMBEDDING_MODEL}, ${tokens} токенів`);
