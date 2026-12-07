-- Execute no SQL Editor do projeto existente. Não executa carga de IPs antigos.
begin;
create table if not exists public.ramal_workstations (
  ramal_id uuid primary key references public.ramais(id) on delete cascade,
  valor text not null default '' check (length(valor) <= 2000)
);
create table if not exists public.ramais_auditoria (
  id bigint generated always as identity primary key,
  ocorrido_em timestamptz not null default now(),
  acao text not null,
  origem text not null,
  ramal_id uuid,
  usuario_id uuid,
  ip_origem text,
  antes jsonb,
  depois jsonb
);
alter table public.ramal_workstations enable row level security;
alter table public.ramais_auditoria enable row level security;
revoke all on public.ramal_workstations, public.ramais_auditoria from public, anon, authenticated;
revoke all on sequence public.ramais_auditoria_id_seq from public, anon, authenticated;
grant select, insert, update, delete on public.ramal_workstations to authenticated;
grant select on public.ramais_auditoria to authenticated;
drop policy if exists "Admins gerenciam workstations" on public.ramal_workstations;
create policy "Admins gerenciam workstations" on public.ramal_workstations for all to authenticated using (exists (select 1 from public.admin_users where user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users where user_id = (select auth.uid())));
drop policy if exists "Admins consultam auditoria" on public.ramais_auditoria;
create policy "Admins consultam auditoria" on public.ramais_auditoria for select to authenticated using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));
create or replace function public.registrar_ramal_auditoria() returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare headers jsonb; ip text; old_data jsonb; new_data jsonb; record_id uuid;
begin
  begin headers := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then headers := '{}'::jsonb; end;
  ip := left(nullif(trim(split_part(headers->>'x-forwarded-for', ',', 1)), ''), 128);
  if TG_OP <> 'INSERT' then old_data := to_jsonb(OLD); end if;
  if TG_OP <> 'DELETE' then new_data := to_jsonb(NEW); end if;
  record_id := coalesce((new_data->>'ramal_id')::uuid, (old_data->>'ramal_id')::uuid, (new_data->>'id')::uuid, (old_data->>'id')::uuid);
  insert into public.ramais_auditoria(acao, origem, ramal_id, usuario_id, ip_origem, antes, depois) values (TG_OP, TG_TABLE_NAME, record_id, auth.uid(), ip, old_data, new_data);
  if TG_OP = 'DELETE' then return OLD; end if; return NEW;
end $$;
revoke all on function public.registrar_ramal_auditoria() from public, anon, authenticated;
drop trigger if exists auditar_ramais on public.ramais;
create trigger auditar_ramais after insert or update or delete on public.ramais for each row execute function public.registrar_ramal_auditoria();
drop trigger if exists auditar_workstations on public.ramal_workstations;
create trigger auditar_workstations after insert or update or delete on public.ramal_workstations for each row execute function public.registrar_ramal_auditoria();
create or replace function public.admin_salvar_ramal(p_id uuid, p_local text, p_setor text, p_subsetor text, p_ramal text, p_colaborador text, p_workstations text) returns uuid language plpgsql security invoker set search_path = pg_catalog as $$
declare saved_id uuid;
begin
  if not exists (select 1 from public.admin_users where user_id = auth.uid()) then raise exception 'Acesso não autorizado'; end if;
  if p_id is null then insert into public.ramais(local,setor,subsetor,ramal,colaborador) values(p_local,p_setor,p_subsetor,p_ramal,p_colaborador) returning id into saved_id;
  else update public.ramais set local=p_local,setor=p_setor,subsetor=p_subsetor,ramal=p_ramal,colaborador=p_colaborador where id=p_id returning id into saved_id; end if;
  if saved_id is null then raise exception 'Ramal não encontrado ou não autorizado'; end if;
  if coalesce(trim(p_workstations),'') = '' then delete from public.ramal_workstations where ramal_id=saved_id;
  else insert into public.ramal_workstations as w(ramal_id,valor) values(saved_id,p_workstations) on conflict(ramal_id) do update set valor=excluded.valor where w.valor is distinct from excluded.valor; end if;
  return saved_id;
end $$;
revoke all on function public.admin_salvar_ramal(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.admin_salvar_ramal(uuid,text,text,text,text,text,text) to authenticated;
commit;
