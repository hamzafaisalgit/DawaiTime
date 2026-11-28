-- Caregivers manage medicines for the people they look after ("Abu", "Ami").

create table public.care_recipients (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  relation text not null default '' check (char_length(relation) <= 40),
  created_at timestamptz not null default now()
);

create index care_recipients_caregiver_id_idx on public.care_recipients (caregiver_id);

-- Removing a person keeps their prescriptions; they just stop being labelled.
alter table public.prescriptions
  add column recipient_id uuid references public.care_recipients (id) on delete set null;

create index prescriptions_recipient_id_idx on public.prescriptions (recipient_id);

grant select on public.care_recipients to authenticated;
grant insert (caregiver_id, name, relation), delete on public.care_recipients to authenticated;
grant update (name, relation) on public.care_recipients to authenticated;
grant all on public.care_recipients to service_role;

grant insert (recipient_id), update (recipient_id) on public.prescriptions to authenticated;

alter table public.care_recipients enable row level security;

create policy "care_recipients: caregiver reads own"
  on public.care_recipients for select to authenticated
  using (caregiver_id = auth.uid());

create policy "care_recipients: caregiver adds own"
  on public.care_recipients for insert to authenticated
  with check (
    caregiver_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'caregiver')
  );

create policy "care_recipients: caregiver updates own"
  on public.care_recipients for update to authenticated
  using (caregiver_id = auth.uid())
  with check (caregiver_id = auth.uid());

create policy "care_recipients: caregiver deletes own"
  on public.care_recipients for delete to authenticated
  using (caregiver_id = auth.uid());

-- A prescription can only be labelled with someone from its owner's own list.
create function public.check_prescription_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.recipient_id is not null and not exists (
    select 1 from public.care_recipients c
    where c.id = new.recipient_id and c.caregiver_id = new.patient_id
  ) then
    raise exception 'This person is not in your list' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger prescriptions_check_recipient
  before insert or update of recipient_id on public.prescriptions
  for each row execute function public.check_prescription_recipient();

revoke execute on function public.check_prescription_recipient() from public, anon, authenticated;

-- "Abu B." as before, plus "for Ami" when a caregiver sent it for someone.
create or replace function public.request_patient_label(request_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(trim(pr.full_name), '') = '' then 'Patient'
    when position(' ' in trim(pr.full_name)) = 0 then trim(pr.full_name)
    else split_part(trim(pr.full_name), ' ', 1) || ' '
      || upper(left(regexp_replace(trim(pr.full_name), '^.*\s', ''), 1)) || '.'
  end
  || coalesce(' for ' || nullif(trim(cr.name), ''), '')
  from public.requests r
  join public.pharmacies ph on ph.id = r.pharmacy_id
  join public.prescriptions p on p.id = r.prescription_id
  join public.profiles pr on pr.id = p.patient_id
  left join public.care_recipients cr on cr.id = p.recipient_id
  where r.id = request_patient_label.request_id
    and ph.owner_id = auth.uid()
    and ph.status = 'approved';
$$;
