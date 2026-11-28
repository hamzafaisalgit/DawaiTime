-- New reservations get "DT-1234" pickup codes. Existing "DY-" codes keep working, and a new code
-- never reuses the digits of a live "DY-" code, so the four digits alone still identify one order.

create or replace function public.new_pickup_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  digits text;
begin
  for attempt in 1..50 loop
    digits := lpad(floor(random() * 10000)::integer::text, 4, '0');
    if not exists (
      select 1 from public.reservations where pickup_code in ('DT-' || digits, 'DY-' || digits)
    ) then
      return 'DT-' || digits;
    end if;
  end loop;
  raise exception 'could not allocate a unique pickup code';
end;
$$;

create or replace function public.set_pickup_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.pickup_code is null then
    new.pickup_code := public.new_pickup_code();
  end if;
  return new;
end;
$$;
