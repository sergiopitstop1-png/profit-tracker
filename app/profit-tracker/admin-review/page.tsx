import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function AdminReviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.from("books")
    .select("id,nome,intestatario")
    .eq("user_id", user.id)
    .order("nome")
    .order("id")
    .limit(1000);

  return (
    <main style={{ padding: 24, maxWidth: 1000, margin: "auto" }}>
      <h1>Revisione amministrativa conti</h1>
      <p>Inventario in sola lettura. Nessuna apertura automatica, giocata o modifica dei saldi.</p>
      {error ? <p role="alert">Impossibile leggere i conti. Verificare permessi e schema.</p> : (
        <>
          <p>Conti visualizzati: {data?.length ?? 0}{data?.length === 1000 ? " (limite raggiunto)" : ""}</p>
          <table style={{ width: "100%", textAlign: "left" }}>
            <thead><tr><th>Bookmaker</th><th>Intestatario</th></tr></thead>
            <tbody>{(data ?? []).map(b => <tr key={String(b.id)}><td>{b.nome}</td><td>{b.intestatario}</td></tr>)}</tbody>
          </table>
        </>
      )}
    </main>
  );
}
