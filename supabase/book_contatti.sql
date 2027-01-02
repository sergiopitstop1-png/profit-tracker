-- 02/01/2027 · CONTATTI BOOK: assistenza di ogni bookmaker (email, PEC, telefono, chat...), aperti da un popup sul book.
-- Eseguire UNA volta nel SQL Editor di Supabase (si puo' rilanciare senza danni). Non tocca nessuna tabella esistente.
-- book_chiave = nome del book senza spazi, accenti e maiuscole (es. "Eplay24" -> "eplay24"): vale per tutti i conti di quel book.
create table if not exists public.book_contatti (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_chiave text not null,
  book_nome text not null,
  email text,
  pec text,
  telefono text,
  whatsapp text,
  chat_url text,
  orari text,
  note text,
  aggiornato timestamptz not null default now(),
  unique (user_id, book_chiave)
);

-- Ognuno vede e modifica solo i propri contatti.
alter table public.book_contatti enable row level security;

drop policy if exists book_contatti_select on public.book_contatti;
drop policy if exists book_contatti_insert on public.book_contatti;
drop policy if exists book_contatti_update on public.book_contatti;
drop policy if exists book_contatti_delete on public.book_contatti;

create policy book_contatti_select on public.book_contatti for select to authenticated using (auth.uid() = user_id);
create policy book_contatti_insert on public.book_contatti for insert to authenticated with check (auth.uid() = user_id);
create policy book_contatti_update on public.book_contatti for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy book_contatti_delete on public.book_contatti for delete to authenticated using (auth.uid() = user_id);
