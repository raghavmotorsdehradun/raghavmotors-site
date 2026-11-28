-- LOCAL ONLY. Two fixed test users for the local backend (stand-in auth.users).
-- Passwords are not stored in the database: the Node auth stub checks them.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@local.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'visitor@local.test')
on conflict (id) do nothing;

insert into public.admin_users (user_id, display_name)
values ('00000000-0000-4000-8000-0000000000a1', 'Local Admin')
on conflict (user_id) do nothing;
