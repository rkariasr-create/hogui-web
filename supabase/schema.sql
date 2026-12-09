-- Hogui: base de datos del MVP (reservas, profesionales, administración)
-- Se ejecuta una sola vez en el proyecto de Supabase.

create extension if not exists pgcrypto;

-- ───────────── Perfiles ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  role text not null default 'client' check (role in ('client','pro','admin')),
  full_name text,
  phone text,
  address text,
  address_ref text,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_emails (email text primary key);
insert into public.admin_emails values ('hola@hogui.app'), ('rkariasr@gmail.com') on conflict do nothing;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, lower(new.email),
          case when exists (select 1 from public.admin_emails a where a.email = lower(new.email)) then 'admin' else 'client' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ───────────── Profesionales ─────────────
create table if not exists public.pros (
  id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','paused')),
  sector text,
  skills text[] not null default '{}',
  experience text,
  about text,
  photo_url text,
  admin_notes text,
  created_at timestamptz not null default now()
);

-- ───────────── Ajustes (datos de pago que muestra la app) ─────────────
create table if not exists public.settings (key text primary key, value text, updated_at timestamptz default now());
insert into public.settings (key, value) values ('pago', 'Los datos para transferencia y Deuna se publican aquí desde el panel de administración.') on conflict do nothing;

-- ───────────── Reservas ─────────────
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  group_code text not null,
  client_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('h4','h8','mensual')),
  visit_no int not null default 1,
  sector text not null,
  service_date date not null,
  start_time time not null,
  hours int not null,
  home_type text,
  priorities text[] not null default '{}',
  notes text,
  client_name text, client_phone text, address text, address_ref text,
  price numeric(8,2) not null,
  status text not null default 'pendiente_pago' check (status in ('pendiente_pago','pago_en_revision','confirmada','asignada','en_camino','en_curso','completada','cancelada')),
  pro_id uuid references public.pros(id),
  eta_minutes int,
  receipt_path text,
  paid_at timestamptz, assigned_at timestamptz, on_way_at timestamptz, arrived_at timestamptz, finished_at timestamptz, cancelled_at timestamptz,
  help_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_client on public.bookings(client_id);
create index if not exists bookings_pro on public.bookings(pro_id);
create index if not exists bookings_date on public.bookings(service_date);

create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings for each row execute function public.touch();

-- ───────────── Seguridad por filas ─────────────
alter table public.profiles enable row level security;
alter table public.pros enable row level security;
alter table public.bookings enable row level security;
alter table public.settings enable row level security;
alter table public.admin_emails enable row level security;

drop policy if exists "perfil propio" on public.profiles;
create policy "perfil propio" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "editar perfil propio" on public.profiles;
create policy "editar perfil propio" on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- Evita que un usuario se cambie el rol a sí mismo
create or replace function public.guard_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and coalesce(current_setting('hogui.allow_role', true), '') <> '1' then new.role = old.role; end if;
  if new.email is distinct from old.email and not public.is_admin() then new.email = old.email; end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_role();

drop policy if exists "pro propio" on public.pros;
create policy "pro propio" on public.pros for select using (id = auth.uid() or public.is_admin());
drop policy if exists "admin pros" on public.pros;
create policy "admin pros" on public.pros for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin reservas" on public.bookings;
create policy "admin reservas" on public.bookings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "cliente ve sus reservas" on public.bookings;
create policy "cliente ve sus reservas" on public.bookings for select using (client_id = auth.uid());

drop policy if exists "leer ajustes" on public.settings;
create policy "leer ajustes" on public.settings for select using (auth.role() = 'authenticated');
drop policy if exists "admin ajustes" on public.settings;
create policy "admin ajustes" on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- ───────────── Funciones de la app ─────────────
create or replace function public.ec_today() returns date language sql stable as $$ select (now() at time zone 'America/Guayaquil')::date $$;

create or replace function public.create_booking(p_sector text, p_date date, p_time time, p_plan text, p_home text, p_tasks text[], p_notes text)
returns text language plpgsql security definer set search_path = public as $$
declare pr public.profiles; g text; hrs int; price numeric; n int; i int;
begin
  if auth.uid() is null then raise exception 'Hogui: inicia sesión para reservar.'; end if;
  select * into pr from public.profiles where id = auth.uid();
  if pr.full_name is null or pr.phone is null or pr.address is null then raise exception 'Hogui: completa tus datos antes de reservar.'; end if;
  if p_sector not in ('carolina','batan') then raise exception 'Hogui: todavía no llegamos a ese sector.'; end if;
  if p_date < public.ec_today() + 1 then raise exception 'Hogui: elige un día a partir de mañana.'; end if;
  if p_plan not in ('h4','h8','mensual') then raise exception 'Hogui: elige una duración válida.'; end if;
  hrs := case when p_plan = 'h8' then 8 else 4 end;
  if p_time < time '08:00' or (hrs = 8 and p_time > time '09:00') or (hrs = 4 and p_time > time '14:00') then raise exception 'Hogui: elige una hora de llegada válida.'; end if;
  if (select count(*) from public.bookings where client_id = auth.uid() and created_at > now() - interval '1 hour') >= 6 then raise exception 'Hogui: hiciste muchas reservas seguidas. Escríbenos si necesitas ayuda.'; end if;
  price := case p_plan when 'h4' then 25 when 'h8' then 46 else 24.75 end;
  n := case when p_plan = 'mensual' then 4 else 1 end;
  g := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
  for i in 1..n loop
    insert into public.bookings (code, group_code, client_id, plan, visit_no, sector, service_date, start_time, hours, home_type, priorities, notes,
      client_name, client_phone, address, address_ref, price)
    values (case when n = 1 then g else g || '-' || i end, g, auth.uid(), p_plan, i, p_sector, p_date + (i - 1) * 7, p_time, hrs, p_home,
      coalesce(p_tasks, '{}'), left(p_notes, 400), pr.full_name, pr.phone, pr.address, pr.address_ref, price);
  end loop;
  return g;
end $$;

create or replace function public.my_bookings()
returns table (id uuid, code text, group_code text, plan text, visit_no int, sector text, service_date date, start_time time, hours int,
  priorities text[], notes text, address text, price numeric, status text, eta_minutes int, receipt_path text,
  on_way_at timestamptz, arrived_at timestamptz, finished_at timestamptz, help_requested_at timestamptz, created_at timestamptz,
  pro_name text, pro_photo text, pro_skills text[])
language sql stable security definer set search_path = public as $$
  select b.id, b.code, b.group_code, b.plan, b.visit_no, b.sector, b.service_date, b.start_time, b.hours, b.priorities, b.notes, b.address,
    b.price, b.status, b.eta_minutes, b.receipt_path, b.on_way_at, b.arrived_at, b.finished_at, b.help_requested_at, b.created_at,
    split_part(pp.full_name, ' ', 1), p.photo_url, p.skills
  from public.bookings b left join public.pros p on p.id = b.pro_id left join public.profiles pp on pp.id = p.id
  where b.client_id = auth.uid() order by b.service_date desc, b.start_time desc;
$$;

create or replace function public.payment_info() returns text language sql stable security definer set search_path = public as $$
  select value from public.settings where key = 'pago' and auth.uid() is not null;
$$;

create or replace function public.submit_receipt(p_group text, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_path not like auth.uid()::text || '/%' then raise exception 'Hogui: comprobante no válido.'; end if;
  update public.bookings set receipt_path = p_path, status = 'pago_en_revision'
  where group_code = p_group and client_id = auth.uid() and status in ('pendiente_pago','pago_en_revision');
  if not found then raise exception 'Hogui: esta reserva ya no acepta comprobantes.'; end if;
end $$;

create or replace function public.cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status = 'cancelada', cancelled_at = now()
  where id = p_id and client_id = auth.uid() and status in ('pendiente_pago','pago_en_revision','confirmada')
    and (status <> 'confirmada' or (service_date + start_time) > (now() at time zone 'America/Guayaquil') + interval '24 hours');
  if not found then raise exception 'Hogui: esta reserva ya no se puede cancelar en línea. Escríbenos por WhatsApp.'; end if;
end $$;

create or replace function public.request_help(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set help_requested_at = now()
  where id = p_id and (client_id = auth.uid() or pro_id = auth.uid()) and status in ('asignada','en_camino','en_curso');
end $$;

-- Profesionales
create or replace function public.apply_pro(p_name text, p_phone text, p_sector text, p_skills text[], p_experience text, p_about text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Hogui: inicia sesión para postular.'; end if;
  perform set_config('hogui.allow_role', '1', true);
  update public.profiles set full_name = p_name, phone = p_phone, role = case when role = 'admin' then role else 'pro' end where id = auth.uid();
  insert into public.pros (id, sector, skills, experience, about) values (auth.uid(), p_sector, coalesce(p_skills, '{}'), left(p_experience, 600), left(p_about, 600))
  on conflict (id) do update set sector = excluded.sector, skills = excluded.skills, experience = excluded.experience, about = excluded.about;
end $$;

create or replace function public.pro_bookings()
returns table (id uuid, code text, plan text, sector text, service_date date, start_time time, hours int, home_type text, priorities text[], notes text,
  client_name text, client_phone text, address text, address_ref text, price numeric, status text, eta_minutes int,
  on_way_at timestamptz, arrived_at timestamptz, finished_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.code, b.plan, b.sector, b.service_date, b.start_time, b.hours, b.home_type, b.priorities, b.notes,
    b.client_name, b.client_phone, b.address, b.address_ref, b.price, b.status, b.eta_minutes, b.on_way_at, b.arrived_at, b.finished_at
  from public.bookings b join public.pros p on p.id = b.pro_id
  where b.pro_id = auth.uid() and p.status = 'approved' and b.status in ('asignada','en_camino','en_curso','completada')
  order by b.service_date, b.start_time;
$$;

create or replace function public.pro_action(p_id uuid, p_action text, p_eta int default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_action = 'en_camino' then
    update public.bookings set status = 'en_camino', on_way_at = now(), eta_minutes = greatest(5, least(coalesce(p_eta, 20), 120)) where id = p_id and pro_id = auth.uid() and status = 'asignada';
  elsif p_action = 'llegue' then
    update public.bookings set status = 'en_curso', arrived_at = now() where id = p_id and pro_id = auth.uid() and status = 'en_camino';
  elsif p_action = 'termine' then
    update public.bookings set status = 'completada', finished_at = now() where id = p_id and pro_id = auth.uid() and status = 'en_curso';
  else raise exception 'Hogui: acción no válida.'; end if;
  if not found then raise exception 'Hogui: no se pudo actualizar el servicio. Recarga la página.'; end if;
end $$;

-- Permisos de ejecución
revoke execute on all functions in schema public from public, anon;
grant execute on function public.create_booking, public.my_bookings, public.payment_info, public.submit_receipt, public.cancel_booking,
  public.request_help, public.apply_pro, public.pro_bookings, public.pro_action, public.is_admin, public.ec_today to authenticated;

-- ───────────── Archivos: comprobantes (privado) y fotos de profesionales (público) ─────────────
insert into storage.buckets (id, name, public) values ('comprobantes', 'comprobantes', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true) on conflict (id) do nothing;

drop policy if exists "subir comprobante propio" on storage.objects;
create policy "subir comprobante propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ver comprobante propio o admin" on storage.objects;
create policy "ver comprobante propio o admin" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "admin fotos" on storage.objects;
create policy "admin fotos" on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and public.is_admin()) with check (bucket_id = 'fotos' and public.is_admin());

-- ───────────── Permisos de tablas (migración hogui_table_grants) ─────────────
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.pros to authenticated;
grant select, insert, update, delete on public.bookings to authenticated;
grant select, insert, update, delete on public.settings to authenticated;
revoke all on public.admin_emails from anon, authenticated;
revoke all on public.profiles, public.pros, public.bookings, public.settings from anon;

-- 9-dic-2026: aceptación de términos (ver migración terms_acceptance aplicada en Supabase):
-- tabla terms_acceptances(user_id, kind 'hogar'|'pro', version, accepted_at, user_agent),
-- funciones terms_version() = '2026-12-09', accept_terms(kind, version, ua), has_terms(kind).
-- create_booking exige has_terms('hogar'); apply_pro exige has_terms('pro') y limpia habilidades (máx. 15, 40 caracteres).

-- 9-dic-2026 (mediodía): reservas el mismo día y ubicación exacta (migración booking_location_and_same_day):
-- bookings.lat/lng y profiles.lat/lng; ec_now(); pilot_sector(lat, lng) devuelve 'carolina' | 'batan' | null
-- según el contorno de la zona piloto (mismo contorno que ZONA en assets/config.js).
-- create_booking(p_lat, p_lng, p_address, p_ref, p_date, p_time, p_plan, p_tasks, p_notes): sector por coordenadas,
-- llegada cada 30 min desde 08:00 (hasta 14:00 en 4 h; hasta 09:00 en 8 h), mínimo 1 hora de anticipación (hora de Ecuador).
-- pro_bookings() ahora devuelve lat y lng.

-- 9-dic-2026: lista de espera de próximos servicios (migración waitlist_verticals):
-- tabla waitlist(vertical 'chef'|'mascotas'|'jardin'|'arreglos', email, user_id), solo el admin la lee;
-- join_waitlist(vertical, email) para anon y authenticated; waitlist_counts() para mostrar cifras (la web solo las muestra desde 25).
