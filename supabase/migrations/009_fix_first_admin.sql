-- BUG FIX: the documented "create the first admin" step (docs/SETUP.md) runs `update profiles set role='admin'`
-- in the Supabase SQL editor, where there is no logged-in user (auth.uid() is null). The guard trigger rejected it.
-- Only block field changes made by an end user's JWT (auth.uid() not null) who is not an admin.
-- Browser clients always carry a uid, so students/vendors still cannot change role, is_active or email.
create or replace function protect_profile_fields() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not is_admin()
     and (new.role <> old.role or new.is_active <> old.is_active or new.email <> old.email) then
    raise exception 'FORBIDDEN_FIELD_CHANGE';
  end if;
  return new;
end $$;
