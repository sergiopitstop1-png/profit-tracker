import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase-server";
import Dashboard from "./Dashboard";
import { category, summarize, romeDay } from "./activity.mjs";

export const dynamic = "force-dynamic";

export default async function AdminReviewPage() {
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
    read("admin_reviews", "id,book_id,activity_date,note,created_at", "id")
  ]);
  if (!books) return <p role="alert">Impossibile caricare i conti.</p>;
  const today = romeDay();
  reviews?.sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
  return <Dashboard limited={books.filter(b => category(b) === 'limited').length}
    unused={books.filter(b => category(b) === 'unused').length} rows={summarize(books, history ?? [], reviews ?? [], today)}
    today={today} historyOK={history !== null} ready={reviews !== null} />;
}
