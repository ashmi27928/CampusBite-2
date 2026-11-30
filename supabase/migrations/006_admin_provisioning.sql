-- Admin-provisioned accounts (vendors) may use non-college emails.
-- SECURITY: the marker lives in raw_app_meta_data, which only the service role can set.
-- raw_user_meta_data is client-controlled at sign-up and must never grant a role or bypass the domain rule.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare allowed text; dom text; ok boolean := false; d text; prov text; new_role user_role := 'student';
begin
  prov := new.raw_app_meta_data->>'provisioned_role';
  if prov = 'vendor' then
    new_role := 'vendor';
  else
    select value into allowed from platform_settings where key = 'allowed_email_domains';
    dom := lower(split_part(new.email, '@', 2));
    if allowed is not null and length(trim(allowed)) > 0 then
      foreach d in array string_to_array(lower(allowed), ',') loop
        if trim(d) = dom then ok := true; end if;
      end loop;
      if not ok then raise exception 'Email domain % is not allowed', dom; end if;
    end if;
  end if;
  insert into profiles (id, full_name, student_id, email, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          case when new_role = 'student' then nullif(new.raw_user_meta_data->>'student_id','') end,
          new.email, new_role);
  return new;
end $$;
