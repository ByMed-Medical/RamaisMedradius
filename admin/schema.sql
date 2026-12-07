-- Execute uma única vez em um projeto Supabase novo pelo SQL Editor.
create table public.ramais (
  id uuid primary key default gen_random_uuid(),
  local text not null check (length(trim(local)) between 1 and 160),
  setor text not null check (length(trim(setor)) <= 160),
  subsetor text not null default '' check (length(subsetor) <= 200),
  ramal text not null check (length(trim(ramal)) between 1 and 30),
  colaborador text not null default '' check (length(colaborador) <= 250)
);
create table public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.ramais enable row level security;
alter table public.admin_users enable row level security;
revoke all on public.ramais, public.admin_users from anon, authenticated;
grant select on public.ramais to anon, authenticated;
grant insert, update, delete on public.ramais to authenticated;
grant select on public.admin_users to authenticated;
create policy "Leitura publica dos ramais" on public.ramais for select to anon, authenticated using (true);
create policy "Administrador consulta proprio acesso" on public.admin_users for select to authenticated using (user_id = (select auth.uid()));
create policy "Administrador adiciona ramal" on public.ramais for insert to authenticated with check (exists (select 1 from public.admin_users where user_id = (select auth.uid())));
create policy "Administrador altera ramal" on public.ramais for update to authenticated using (exists (select 1 from public.admin_users where user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users where user_id = (select auth.uid())));
create policy "Administrador exclui ramal" on public.ramais for delete to authenticated using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));
