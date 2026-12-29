import { withDb } from "../src/lib/db/client";
import { migrate } from "../src/lib/db/migrate";

const applied = await withDb(migrate);
console.log(applied.length > 0 ? `Застосовано: ${applied.join(", ")}` : "База актуальна");
