-- An approved pharmacy may still move its map pin, fix its address and pause requests from the
-- app, but its name, pharmacist and NTN were what the admin approved, so those stay fixed.

create function public.guard_approved_pharmacy_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and old.status = 'approved'
     and (
       new.name is distinct from old.name
       or new.pharmacist_name is distinct from old.pharmacist_name
       or new.ntn is distinct from old.ntn
     ) then
    raise exception 'Only the location and address of an approved pharmacy can be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger pharmacies_guard_approved_update
  before update on public.pharmacies
  for each row execute function public.guard_approved_pharmacy_update();

revoke execute on function public.guard_approved_pharmacy_update() from public, anon, authenticated;
