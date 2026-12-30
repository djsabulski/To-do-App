-- Run this once in Supabase: SQL Editor > New query > paste > Run

-- 1. The table: one row per to-do
create table public.todos (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task       text not null check (char_length(task) between 1 and 200),
  is_done    boolean not null default false,
  created_at timestamptz not null default now()
);

-- Keeps lookups by owner fast
create index todos_user_id_idx on public.todos (user_id);

-- 2. Only logged-in people may use the table at all
revoke all on public.todos from anon, authenticated;
grant select, insert, update, delete on public.todos to authenticated;

-- 3. Row Level Security: each person can reach only their own rows
alter table public.todos enable row level security;

create policy "People manage their own todos"
on public.todos
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
