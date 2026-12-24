-- Appka je iba pre jedného človeka. Aj keby registrácia ostala zapnutá, druhý účet databáza odmietne.
-- Ak raz budeš chcieť ďalší účet: drop trigger one_user on auth.users;
create function private.one_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then raise exception 'Táto appka je súkromná.'; end if;
  return new;
end $$;
revoke all on function private.one_user() from public, anon, authenticated;
create trigger one_user before insert on auth.users for each row execute function private.one_user();
