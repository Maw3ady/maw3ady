begin;

-- Finalization updates appointment version/updated_at under this NOLOGIN role.
-- PostgreSQL also evaluates the appointment's customer_notes CHECK constraint,
-- whose invoker validator needs EXECUTE even though notes are not being changed.
-- Do not expose the private validator to API roles or widen table/RLS access.
grant execute on function maw3ady_private.service_text(text,integer,integer)
  to maw3ady_booking_receipt;

commit;
