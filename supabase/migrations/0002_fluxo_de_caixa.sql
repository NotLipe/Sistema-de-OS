-- Fluxo de caixa. Rode uma vez no SQL Editor, depois do 0001_inicial.sql.
-- Lancamento nao pode ser editado nem apagado: errou, anula e lanca de novo. Assim sempre fica o rastro.

begin;

create type public.cash_kind as enum ('entrada', 'saida');
create type public.payment_method as enum ('pix', 'dinheiro', 'debito', 'credito');

create table public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  kind public.cash_kind not null,
  amount_cents bigint not null check (amount_cents between 1 and 99999999999), -- em centavos, sem erro de arredondamento
  entry_date date not null,
  description text not null check (trim(description) <> ''),
  category text not null check (trim(category) <> ''),
  method public.payment_method not null,
  created_by text not null default coalesce(auth.jwt() ->> 'email', ''),
  created_at timestamptz not null default now(),
  canceled_by text,
  canceled_at timestamptz
);
create index on public.cash_entries (entry_date desc, created_at desc);

create function public.cash_summary(p_from date, p_to date, p_method public.payment_method default null)
returns table (income bigint, expense bigint)
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(amount_cents) filter (where kind = 'entrada'), 0)::bigint,
         coalesce(sum(amount_cents) filter (where kind = 'saida'), 0)::bigint
  from public.cash_entries
  where entry_date between p_from and p_to
    and canceled_at is null
    and (p_method is null or method = p_method);
$$;

-- Unico jeito de mexer num lancamento ja feito. Roda com poder de dono, por isso confere o acesso aqui.
create function public.cancel_cash_entry(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_allowed() then
    raise exception 'Este e-mail não está liberado para usar o sistema.';
  end if;
  update public.cash_entries
  set canceled_at = now(), canceled_by = coalesce(auth.jwt() ->> 'email', '')
  where id = p_id and canceled_at is null;
  if not found then
    raise exception 'Este lançamento já foi anulado ou não existe. Atualize a página.';
  end if;
end;
$$;

alter table public.cash_entries enable row level security;
create policy "liberados leem" on public.cash_entries for select to authenticated using ((select public.is_allowed()));
create policy "liberados criam" on public.cash_entries for insert to authenticated with check ((select public.is_allowed()));

revoke all on public.cash_entries from anon, authenticated;
grant select on public.cash_entries to authenticated;
-- So estas colunas: quem lancou e quando sao preenchidos pelo banco.
grant insert (kind, amount_cents, entry_date, description, category, method) on public.cash_entries to authenticated;

revoke execute on function public.cash_summary(date, date, public.payment_method), public.cancel_cash_entry(uuid)
  from public, anon, authenticated;
grant execute on function public.cash_summary(date, date, public.payment_method), public.cancel_cash_entry(uuid) to authenticated;

commit;
