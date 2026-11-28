-- Deleting a prescription removes its requests and reservation with it. This keeps what the
-- pharmacy needs afterwards: the cancelled order in its Reserved list and a clear answer when
-- someone shows the old pickup code. Written only by the delete-prescription Edge Function.

create table public.reservation_cancellations (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  pickup_code text not null,
  qr_token uuid not null,
  patient_label text not null default 'Patient',
  item_count integer not null default 0,
  cancelled_at timestamptz not null default now()
);

create index reservation_cancellations_pharmacy_id_idx on public.reservation_cancellations (pharmacy_id);
create index reservation_cancellations_pickup_code_idx on public.reservation_cancellations (pickup_code);
create index reservation_cancellations_qr_token_idx on public.reservation_cancellations (qr_token);

grant select on public.reservation_cancellations to authenticated;
grant all on public.reservation_cancellations to service_role;

alter table public.reservation_cancellations enable row level security;

create policy "reservation_cancellations: pharmacy reads own"
  on public.reservation_cancellations for select to authenticated
  using (pharmacy_id = public.my_pharmacy_id());

alter publication supabase_realtime add table public.reservation_cancellations;
