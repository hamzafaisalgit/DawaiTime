-- Demo accounts setup. Not a migration: run it by hand in the Supabase SQL editor.
--
-- 1. Create three users in Dashboard > Authentication > Users > Add user (tick "Auto Confirm User").
-- 2. Put their emails below, then run the whole script. It is safe to run again.
--
-- What it does:
--   - demo patient: role patient, a name and a normal daily routine;
--   - demo pharmacist: role pharmacy, owner of "Shifa Care Pharmacy (Demo)" in Lahore, which stays
--     a demo pharmacy (always listed, approved, and auto-replies after about 15 seconds);
--   - demo admin: role admin, can sign in to the admin website.

do $$
declare
  patient_email    text := 'demo.patient@example.com';
  pharmacist_email text := 'demo.pharmacist@example.com';
  admin_email      text := 'demo.admin@example.com';

  demo_pharmacy_id uuid := '0d3e7a10-0000-4000-8000-00000000d001';
  patient_id    uuid;
  pharmacist_id uuid;
  admin_id      uuid;
begin
  select id into patient_id from auth.users where lower(email) = lower(patient_email);
  select id into pharmacist_id from auth.users where lower(email) = lower(pharmacist_email);
  select id into admin_id from auth.users where lower(email) = lower(admin_email);

  if patient_id is null then raise exception 'No user with email %', patient_email; end if;
  if pharmacist_id is null then raise exception 'No user with email %', pharmacist_email; end if;
  if admin_id is null then raise exception 'No user with email %', admin_email; end if;

  -- Users made in the dashboard get a profile from the sign-up trigger; create one if missing.
  insert into public.profiles (id) values (patient_id), (pharmacist_id), (admin_id)
  on conflict (id) do nothing;

  update public.profiles
  set role = 'patient',
      full_name = coalesce(nullif(full_name, ''), 'Abu Bakar'),
      phone = coalesce(phone, '0300 1234567'),
      breakfast_time = '08:00',
      lunch_time = '13:30',
      dinner_time = '20:30',
      sleep_time = '23:00'
  where id = patient_id;

  update public.profiles
  set role = 'pharmacy',
      full_name = coalesce(nullif(full_name, ''), 'Ayesha Siddiqui'),
      phone = coalesce(phone, '0321 7654321')
  where id = pharmacist_id;

  update public.profiles
  set role = 'admin',
      full_name = coalesce(nullif(full_name, ''), 'DawaiTime Admin')
  where id = admin_id;

  -- owner_id is unique: release any other pharmacy this account registered while testing.
  update public.pharmacies
  set owner_id = null
  where owner_id = pharmacist_id and id <> demo_pharmacy_id;

  update public.pharmacies
  set owner_id = pharmacist_id,
      status = 'approved',
      accepting_requests = true,
      is_demo = true,
      submitted_at = coalesce(submitted_at, now())
  where id = demo_pharmacy_id;

  if not found then
    raise exception 'Demo pharmacy % not found. Run npm run db:push first.', demo_pharmacy_id;
  end if;

  raise notice 'Demo accounts ready: patient %, pharmacist %, admin %',
    patient_email, pharmacist_email, admin_email;
end;
$$;
