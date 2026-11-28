-- Patients can delete a prescription that pharmacies are still working on. New enum values
-- can't be used in the transaction that adds them, so they get their own migration.

alter type public.request_status add value if not exists 'cancelled';
alter type public.reservation_status add value if not exists 'cancelled';
