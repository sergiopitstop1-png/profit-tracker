begin;
create table if not exists public.admin_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  book_id text not null,
  created_at timestamptz not null default now(),
  activity_date date check (activity_date <= (now() at time zone 'Europe/Rome')::date),
  note text not null default '' check (length(note) <= 300)
);
create index if not exists admin_reviews_owner_time on public.admin_reviews(user_id, created_at desc, id);
alter table public.admin_reviews enable row level security;
revoke all on public.admin_reviews from public, anon, authenticated;
grant select, insert(book_id, activity_date, note) on public.admin_reviews to authenticated;
drop policy if exists read_own on public.admin_reviews;
drop policy if exists record_own on public.admin_reviews;
create policy read_own on public.admin_reviews for select to authenticated
  using (user_id = (select auth.uid()));
create policy record_own on public.admin_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.books b where b.id::text = admin_reviews.book_id
  ));
commit;
