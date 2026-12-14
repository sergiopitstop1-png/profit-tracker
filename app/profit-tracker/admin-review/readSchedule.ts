import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase-server";
import { schedule } from "./schedule.mjs";
import { summarize, romeDay } from "./activity.mjs";

export async function readSchedule() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const uid = user.id;
  async function read(table: string, fields: string, key: string) {
    const rows: Record<string, unknown>[] = [];
    for (;;) {
      const query = db.from(table).select(fields);
      // books uses the signed-in user's existing SELECT policies.
      if (table !== "books") query.eq("user_id", uid);
      const { data, error } = await query.order(key).range(rows.length, rows.length + 499);
      if (error || !data) return null;
      if (!data.length) return rows;
      rows.push(...(data as unknown as Record<string, unknown>[]));
    }
  }
  const [books, history, reviews] = await Promise.all([
    read("books", "id,nome,intestatario,note,sport_bloccato", "id"),
    read("lucy_bet_confermate", "data,rec", "key"),
    read("admin_reviews", "id,book_id,activity_date", "id")
  ]);

  if (!books || !history || !reviews) return null
  const today = romeDay()
  return schedule(summarize(books, history, reviews, today),today,history,reviews)
}
