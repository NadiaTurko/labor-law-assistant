import { rateAnswer } from "@/lib/chat/log";
import { getPool } from "@/lib/db/client";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { id, helpful } = (body && typeof body === "object" ? body : {}) as { id?: unknown; helpful?: unknown };
  if (typeof id !== "string" || !UUID.test(id) || typeof helpful !== "boolean") {
    return Response.json({ error: "Некоректна оцінка." }, { status: 400 });
  }
  try {
    const found = await rateAnswer(getPool(), id, helpful);
    return found ? Response.json({ ok: true }) : Response.json({ error: "Відповідь не знайдено." }, { status: 404 });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Не вдалося зберегти оцінку." }, { status: 500 });
  }
}
