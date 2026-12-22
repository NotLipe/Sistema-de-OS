-- Sistema de OS: estrutura inicial.
-- Rode uma vez no Supabase em SQL Editor. Depois libere os e-mails:
--   insert into public.allowed_emails (email) values ('pessoa@exemplo.com');

begin;

-- ---------- Quem pode usar ----------
-- Sem policy de acesso: so da pra mexer nesta lista pelo painel do Supabase.
create table public.allowed_emails (
  email text primary key check (email = lower(trim(email))),
  created_at timestamptz not null default now()
);

create function public.is_allowed() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.allowed_emails
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------- Dados ----------
create type public.order_status as enum ('recebido', 'em_atendimento', 'pronto', 'entregue');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  phone text not null check (phone ~ '^[0-9]{8,15}$'), -- so digitos
  created_at timestamptz not null default now()
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  model text not null check (trim(model) <> ''),
  serial text not null default '', -- IMEI ou numero de serie
  created_at timestamptz not null default now()
);
create index on public.devices (customer_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  device_id uuid not null references public.devices (id),
  status public.order_status not null default 'recebido',
  entry_condition text not null default '',
  defect text not null check (trim(defect) <> ''),
  service text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (device_id);
create index on public.orders (status, number desc);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id),
  status public.order_status not null,
  changed_by text not null default '',
  changed_at timestamptz not null default now()
);
create index on public.order_status_history (order_id);

-- ---------- Historico automatico ----------
create function public.touch_order() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_order();

create function public.log_order_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, coalesce(auth.jwt() ->> 'email', ''));
  end if;
  return new;
end;
$$;
create trigger orders_log_status after insert or update on public.orders
  for each row execute function public.log_order_status();

-- ---------- Consultas ----------
create function public.search_text(value text) returns text
language sql immutable set search_path = ''
as $$
  select translate(lower(value), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
$$;

create view public.order_list with (security_invoker = true) as
select o.id, o.number, o.status, o.entry_condition, o.defect, o.service,
       o.created_at, o.updated_at,
       d.id as device_id, d.model, d.serial,
       c.id as customer_id, c.name as customer_name, c.phone as customer_phone,
       public.search_text(concat_ws(' ', c.name, c.phone, d.model, d.serial, '#' || o.number)) as search
from public.orders o
join public.devices d on d.id = o.device_id
join public.customers c on c.id = d.customer_id;

create view public.customer_list with (security_invoker = true) as
select id, name, phone, created_at,
       public.search_text(concat_ws(' ', name, phone)) as search
from public.customers;

create view public.status_counts with (security_invoker = true) as
select status, count(*)::int as total from public.orders group by status;

-- Cria cliente, aparelho e OS de uma vez: ou grava tudo, ou nao grava nada.
create function public.create_order(
  p_customer_id uuid, p_name text, p_phone text,
  p_device_id uuid, p_model text, p_serial text,
  p_entry_condition text, p_defect text, p_service text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_customer uuid := p_customer_id;
  v_device uuid := p_device_id;
  v_order uuid;
begin
  if v_customer is null then
    insert into public.customers (name, phone) values (trim(p_name), p_phone)
    returning id into v_customer;
  end if;

  if v_device is null then
    insert into public.devices (customer_id, model, serial)
    values (v_customer, trim(p_model), trim(coalesce(p_serial, '')))
    returning id into v_device;
  elsif not exists (
    select 1 from public.devices where id = v_device and customer_id = v_customer
  ) then
    raise exception 'O aparelho não pertence a este cliente';
  end if;

  insert into public.orders (device_id, entry_condition, defect, service)
  values (v_device, trim(coalesce(p_entry_condition, '')), trim(p_defect), trim(coalesce(p_service, '')))
  returning id into v_order;
  return v_order;
end;
$$;

-- ---------- Seguranca ----------
alter table public.allowed_emails enable row level security;
alter table public.customers enable row level security;
alter table public.devices enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_history enable row level security;

create policy "liberados leem" on public.customers for select to authenticated using ((select public.is_allowed()));
create policy "liberados criam" on public.customers for insert to authenticated with check ((select public.is_allowed()));
create policy "liberados editam" on public.customers for update to authenticated using ((select public.is_allowed())) with check ((select public.is_allowed()));

create policy "liberados leem" on public.devices for select to authenticated using ((select public.is_allowed()));
create policy "liberados criam" on public.devices for insert to authenticated with check ((select public.is_allowed()));
create policy "liberados editam" on public.devices for update to authenticated using ((select public.is_allowed())) with check ((select public.is_allowed()));

create policy "liberados leem" on public.orders for select to authenticated using ((select public.is_allowed()));
create policy "liberados criam" on public.orders for insert to authenticated with check ((select public.is_allowed()));
create policy "liberados editam" on public.orders for update to authenticated using ((select public.is_allowed())) with check ((select public.is_allowed()));

create policy "liberados leem" on public.order_status_history for select to authenticated using ((select public.is_allowed()));

-- Permissoes explicitas: visitante sem login nao acessa nada, e ninguem apaga pelo app.
revoke all on public.allowed_emails, public.customers, public.devices, public.orders,
  public.order_status_history, public.order_list, public.customer_list, public.status_counts
  from anon, authenticated;
grant select, insert, update on public.customers, public.devices, public.orders to authenticated;
grant select on public.order_status_history, public.order_list, public.customer_list, public.status_counts to authenticated;

revoke execute on function public.is_allowed(), public.log_order_status(), public.touch_order(),
  public.create_order(uuid, text, text, uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.is_allowed(),
  public.create_order(uuid, text, text, uuid, text, text, text, text, text) to authenticated;

commit;
