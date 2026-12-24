-- Iba na testy: to, čo má Supabase v základe (roly, auth, storage, vault). Do Supabase sa toto nikdy nespúšťa.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit password 'x'; grant anon, authenticated, service_role to authenticator;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, pw text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', ''), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, unique (bucket_id, name)); alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
grant usage on schema storage to anon, authenticated; grant all on storage.objects to anon, authenticated; grant usage on schema storage to service_role;
create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text, name text); create view vault.decrypted_secrets as select id, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (secret, name) values (s, n) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
