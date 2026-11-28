# Backend setup: creating the real Supabase project

**Nothing in this file has been done yet.** It is the checklist for the day the shop's real Supabase project is created. Follow it in order and tick each step.

Who does what:

- **Owner** (Raghav): needs to be there for steps 1 and 3, because they use the shop's accounts and passwords.
- **Project lead**: can do the rest with the owner nearby.

Rules for the whole day:

- **Never write a password or a key into a chat, an email, a file in the project, or GitHub.** This file only says *where* each one goes.
- Use the free plans only (Supabase Free, Cloudflare Free).
- Supabase changes its menu names now and then. Where this file says "menu names may differ slightly", look for the closest wording. If you cannot find something, stop and ask the project lead.
- Words in `<angle brackets>` are things you fill in yourself.

What you need before you start:

- The shop's Gmail (or other email) that will own the Supabase account.
- A password manager (or a notebook kept safe) for the database password.
- The two admin emails: Raghav's and his brother's.
- The final website address, for example `https://www.example.com` (use the real one when it exists; before that, use the Cloudflare address).
- This project on a computer with Node 22 and npm (project lead's laptop).

---

## Step 1. Create the Supabase project

1. Open supabase.com and sign in (or create the account) with the shop's email.
2. Click **New project**. If it asks for an organization, create one called `Raghav Motors`.
3. Fill in the form:
   - **Name:** `raghavmotors`
   - **Database password:** click the button that makes a strong password. **Copy it into the password manager now.** You cannot see it again later (you can only reset it).
   - **Region:** `South Asia (Mumbai)`, also called `ap-south-1`. This is the closest to Dehradun.
   - **Plan:** Free.
4. Click **Create new project** and wait about two minutes.
5. Write down these two things (they are not secret) in the password manager notes:
   - **Project reference** (a short code of about 20 letters, in the project address and under Project Settings).
   - **Project URL**, which looks like `https://<project-ref>.supabase.co`.

Check: the project dashboard opens and shows "Table Editor" and "SQL Editor" in the side menu.

---

## Step 2. Load the database (one paste)

Everything the database needs is in **one file**: `supabase/setup/1-setup.sql`. It is made by a script (`bash supabase/setup/build.sh`) from the 6 migrations in `supabase/migrations/`, in order, followed by Part 1 of `supabase/seed.sql` (the real shop facts). The SQL test suite checks on every run that it is up to date and that it builds a working database on its own, so it never drifts from the sources.

The SAMPLE catalogue is in a **separate** file, `supabase/setup/2-sample-catalogue.sql`, for a preview only.

**Do not run anything in `supabase/tests/`.** That folder has a pretend copy of Supabase for testing on a laptop. Running it on the real project would damage it.

### Way A: the SQL Editor (simplest, nothing to install)

1. In Supabase, click **SQL Editor** in the side menu, then **New query**.
2. Open `supabase/setup/1-setup.sql` on your computer, select **all** of it (about 1,350 lines), copy, paste into the editor, click **Run**.
3. The editor may warn that the query has "destructive operations". That is the `revoke` lines, which take default rights away from visitors. It is expected: confirm and run.
4. It must say "Success. No rows returned". If it shows a red error, **stop**. Copy the error text (it has no secrets) and send it to the project lead. The file is one transaction, so after an error **nothing** was kept: once the problem is fixed, run the whole file again.
5. Run it **once**. A second run fails at the first line that already exists (`type "stock_status" already exists`) and changes nothing; that is harmless.
6. **Preview only:** to show the SAMPLE products, open a new query, paste all of `supabase/setup/2-sample-catalogue.sql` and run it. Skip this for the real launch. It is safe to run twice.

### Way B: the Supabase command line (project lead)

Optional, and an alternative to step 2 of Way A, not an addition. The repo has no `supabase/config.toml` on purpose: `db push` does not need one (checked on 28 Nov 2026 with Supabase CLI 2.122.1 against a local Postgres 16). If `link` ever asks for one, run `npx supabase init` once in the project folder (it creates a config file with no secrets in it).

```
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

- `login` opens a browser. Approve it.
- `link` asks for the database password. Type or paste it at the prompt (it is not saved in the project).
- `db push` shows the files it will run. Check the list has the 6 files in order (`..0100_schema` to `..0600_enquiries`), then confirm.
- **Never run `npx supabase db reset` on this project.** It wipes the database.
- `db push` loads the migrations only. Then run Part 1 of the seed: paste the part of `1-setup.sql` after the line `-- >>> supabase/seed.sql, PART 1 only` into the SQL Editor (or the top of `seed.sql` down to, not including, the `-- SAMPLE DATA` banner).
- Do not mix the two ways on one project: Way A does not record the migrations as applied, so a later `db push` would try to run them again and fail. If Way A was used, keep using the SQL Editor for later changes.

### After loading

1. Open **Table Editor**. You should see 12 tables: `admin_users`, `brands`, `car_makes`, `car_models`, `categories`, `enquiries`, `enquiry_taps`, `product_edits`, `product_fitments`, `product_images`, `products`, `shop_settings`. The list may also show two views, `admin_product_list` and `admin_enquiry_list`.
2. Open `shop_settings`. There must be exactly one row with the shop's phone `09719191710`, second number `07536013474` (`phone_alt`), WhatsApp `919719191710`, address and the links.
3. Open **Storage**. There must be 3 buckets: `product-images` and `site-images` (both marked Public) and `enquiry-photos` (**not** public).

### What is in the seed

`supabase/seed.sql` (the source of both setup files) has two parts:

- **Part 1: real shop facts** (name, phone, second phone, WhatsApp, address, hours, the 24x7 supply line, stock wording, WhatsApp message, map, Google profile, Instagram and Facebook links). Keep these at launch. The banner is left empty on purpose: fill it in from the admin Shop settings screen when the owner has one.
- **Part 2: SAMPLE catalogue**: 23 made-up categories (one visible but empty, two hidden), 8 brands, 7 makes, 28 models, 32 products (RM1001 to RM1031, plus RM1099 with a long name and 10 fitments), 39 photo rows and 45 fitments. Part numbers are plainly fake (`SAMPLE-PN-001` and so on). The photo files do not exist in Storage, so on the real project sample products show broken images. For testing only.

After changing a migration or the seed, run `bash supabase/setup/build.sh` and commit the two regenerated files with the change.

**Before launch, if sample data was loaded:** run the wipe statement at the bottom of `seed.sql`. It is written as a comment so it cannot run by accident; copy the lines between `-- begin;` and `-- commit;` and remove the `-- ` at the start of each line. It is exactly:

```sql
begin;
delete from public.enquiry_taps;
delete from public.product_fitments;
delete from public.product_images;
delete from public.products;
delete from public.car_models;
delete from public.car_makes;
delete from public.brands;
delete from public.categories where parent_id is not null;
delete from public.categories;
alter sequence public.product_code_seq restart with 1001;
commit;
```

It removes all sample products, photos rows, fitments, categories, brands, makes, models and taps, keeps the shop settings, and makes the next product RM1001 again. **Never run it after real products have been entered. It deletes every product.** Afterwards, check that `products` is empty. Sample photo files were never uploaded, so there is nothing to clean in Storage (if someone uploaded test photos, delete them in Storage, `product-images`, folder `products/`; or leave them, and the weekly job removes them after a day).

The wipe does **not** touch `enquiries`: after the site is public those are real customers. If test enquiries were sent during the preview, and only then, remove them before launch with `delete from public.enquiries where created_at < '<launch date>';` (their photos are removed by the weekly job within a week, because their enquiry is gone).

---

## Step 3. Logins (Authentication)

Goal: only the two admins can log in. Nobody else can sign up.

Menu names may differ slightly. The settings are under **Authentication**.

1. **Turn off sign-ups.** Go to Authentication, then **Sign In / Providers** (or "Providers"). Find the switch **Allow new users to sign up** and turn it **off**. Save.
2. **Email on.** In the same place, check that the **Email** provider is turned **on** with email and password sign-in.
3. **Website address.** Go to Authentication, then **URL Configuration**:
   - **Site URL:** the live website address, for example `https://www.example.com`.
   - **Redirect URLs:** add the admin address `https://www.example.com/admin` **and the set-password page `https://www.example.com/admin/reset-password`** (the invite and "forgot password" links land there). Add the local test addresses too (`http://localhost:4321/admin` and `http://localhost:4321/admin/reset-password`) if the project lead will test on a laptop.
   - In **Email Templates** (same Authentication menu), the "Invite user" and "Reset password" templates use `{{ .ConfirmationURL }}`; keep them as they are, the redirect above decides where the link ends up.
4. **Invite the two admins.** Go to Authentication, then **Users**, click **Invite user** (menu names may differ slightly), type the first email, send. Repeat for the second email.
5. Each admin opens the email and sets a password. **They keep the password themselves** (their own password manager). Nobody else should know it.
6. **Make them admins.** Being invited is not enough. Go to **SQL Editor** and run this once for each admin, with the real email and a short name:

   ```sql
   insert into public.admin_users (user_id, display_name)
   select id, 'Raghav' from auth.users where email = '<raghav-email>';
   ```

   ```sql
   insert into public.admin_users (user_id, display_name)
   select id, 'Brother' from auth.users where email = '<brother-email>';
   ```

   Then run `select * from public.admin_users;`. You must see 2 rows. If you see 0, the email was typed differently from the invite. Fix the email and run it again.

Two things to watch (as far as we know today; check on the day):

- **Email delivery on the free plan is limited.** Supabase's built-in email sender is meant for testing: it allows only a few emails an hour (recently about 2 to 4), and may only send to addresses that are members of your Supabase organization. Check the current limit on the day under Authentication, Rate Limits. If the invite does not arrive: check spam, wait an hour, then use the fallback.
- **Fallback with no email: "Create new user" with auto-confirm.** Authentication, **Users**, **Add user**, **Create new user**: type the admin's email and a temporary password, tick **Auto Confirm User**, create. The owner gives the temporary password to the admin in person (never by chat or email), and the admin changes it at once with "Forgot password" later, or from the admin page. Then do step 6 below for that user as usual.
- "Forgot password" uses the same email sender, so it has the same limit. The longer-term fix is a proper email sender (custom SMTP) for the shop's domain.
- The set-password page is `/admin/reset-password` on the site (being built by the frontend team). Check it exists on the live site before relying on invite links.

Check: a third email address cannot sign up on the admin page (it says sign-ups are not allowed).

---

## Step 4. Check the safety settings

These checks prove the database is locked the way we designed it. Run each query in **SQL Editor**. Nothing here changes anything.

### 4a. The Data API shows the `public` schema

Open **Project Settings**, then **API** (or **Data API**; menu names may differ slightly). Find **Exposed schemas**. It must include `public`. This is normally the default.

### 4b. Row protection is on for every table

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

Expected: 12 rows, and `rowsecurity` is `true` on every one.

### 4c. Who is allowed to do what (table grants)

```sql
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by 1, 2, 3;
```

Expected: **45 rows** in total (counted on the tested local copy).

**`anon` (visitors), 8 rows, all `SELECT`:** `brands`, `car_makes`, `car_models`, `categories`, `product_fitments`, `product_images`, `products`, `shop_settings`.

**`authenticated` (logged in), 37 rows:**

| Table | Allowed |
|---|---|
| `brands`, `car_makes`, `car_models`, `categories`, `product_fitments`, `product_images`, `products` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (7 tables x 4 = 28 rows) |
| `shop_settings` | `SELECT`, `UPDATE` (2 rows) |
| `admin_users` | `SELECT` (1 row) |
| `admin_product_list` | `SELECT` (1 row) |
| `enquiry_taps` | `SELECT` (1 row) |
| `product_edits` | `SELECT` (1 row) |
| `enquiries` | `SELECT`, `DELETE` (2 rows) |
| `admin_enquiry_list` | `SELECT` (1 row) |

Total for `authenticated`: 28 + 2 + 1 + 1 + 1 + 1 + 2 + 1 = 37. (Row protection still lets only admins see rows of `admin_users`, `enquiry_taps`, `product_edits` and `enquiries`.) **`anon` has nothing on `enquiries` in this list: visitors can never read customer details.**

**What must NOT appear:** `TRUNCATE`, `REFERENCES` or `TRIGGER` for anyone, and any `INSERT`, `UPDATE` or `DELETE` for `anon`. If you see any, stop and tell the project lead. (Row protection still limits what `authenticated` can touch to the admins.)

`enquiry_taps` insert is given on 4 columns only, which this query does not show. Check it here:

```sql
select grantee, column_name
from information_schema.role_column_grants
where table_schema = 'public' and table_name = 'enquiry_taps'
  and privilege_type = 'INSERT' and grantee in ('anon', 'authenticated')
order by 1, 2;
```

Expected: 8 rows: for each of `anon` and `authenticated`, the columns `channel`, `page_path`, `product_id`, `source`. No `id`, no `created_at`.

The same for the enquiry forms:

```sql
select grantee, privilege_type, string_agg(column_name, ', ' order by column_name)
from information_schema.role_column_grants
where table_schema = 'public' and table_name = 'enquiries'
  and privilege_type in ('INSERT', 'UPDATE') and grantee in ('anon', 'authenticated')
group by 1, 2 order by 1, 2;
```

Expected 3 rows: `anon` INSERT and `authenticated` INSERT, each with the 16 columns `battery_details, car_make, car_model, car_year, email, id, location_text, location_url, message, name, offers_ok, page_path, phone, product_id, source, type` (no `status`, `admin_note`, `created_at`, `updated_at`), and `authenticated` UPDATE with `admin_note, status` only.

### 4d. Who can run the functions

```sql
select routine_name, grantee
from information_schema.routine_privileges
where routine_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
order by 1, 2;
```

What must be true:

- `purge_old_data`, `find_orphan_files`, `find_expired_enquiry_photos`, `refresh_product_search`, `stamp_product_edit` and `enquiry_before_insert` appear for **nobody** in this list.
- The admin functions (`duplicate_product`, `reorder_product_images`, `set_product_fitments`, `trash_product`, `restore_product`, `enquiry_stats`, `storage_used_bytes`) appear for `authenticated` only, **not** for `anon` and not for `PUBLIC`.
- `search_products` appears for `anon` and `authenticated`.
- Small helper functions (`is_admin`, `product_is_live`, `category_is_public`, `slugify`, `norm_part`, and `enquiry_photo_upload_ok`, which the photo upload rule calls) and behind-the-scenes trigger functions may also appear. That is fine.

The weekly job's functions are for the secret key only. Check that too:

```sql
select p.proname, has_function_privilege('service_role', p.oid, 'EXECUTE') as job_can_run
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('purge_old_data', 'find_orphan_files', 'find_expired_enquiry_photos', 'storage_used_bytes');
```

Expected: 4 rows, all `true`.

Send the result to the project lead if any rule above is broken.

### 4e. Photo buckets

```sql
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;
```

Expected 3 rows:

| id | public | file_size_limit | allowed_mime_types |
|---|---|---|---|
| `enquiry-photos` | **false** | 400000 | image/webp, image/jpeg |
| `product-images` | true | 400000 | image/webp, image/jpeg |
| `site-images` | true | 600000 | image/webp, image/jpeg, image/svg+xml, image/png |

`enquiry-photos` holds customers' photos and **must not be public**. If it shows `true`, switch it off in Storage > the bucket > Edit bucket, and tell the project lead.

You can also see them in **Storage** in the side menu.

### 4f. Photo upload rules (7 policies)

```sql
select policyname, cmd
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
```

Expected, 7 rows: `admins delete enquiry photos` (DELETE), `admins delete images` (DELETE), `admins list images` (SELECT), `admins read enquiry photos` (SELECT), `admins replace images` (UPDATE), `admins upload images` (INSERT), `visitors upload enquiry photos` (INSERT). If other policies are listed, tell the project lead.

The upload limits for customer photos (5 per enquiry, 100 an hour, 300 MB in all) are counted by a function that reads `storage.objects` with the database owner's rights. Check that the owner can see the files there:

```sql
select rolname, rolbypassrls from pg_roles where rolname = 'postgres';
```

Expected: `rolbypassrls` is `true`. If it is `false`, tell the project lead: the 5-per-enquiry count and the size limits then need a different way of reading the files (the weekly job's lookups read `storage.objects` the same way).

### 4g. Enquiry taps work for visitors but cannot be read

This is done from outside, so it also proves the keys. Do it after step 5. Open a terminal and run (fill in your two values; the key is the public one):

```
curl -s -o /dev/null -w "%{http_code}\n" -X POST "<project-url>/rest/v1/enquiry_taps" -H "apikey: <publishable-key>" -H "Content-Type: application/json" -H "Prefer: return=minimal" -d '{"channel":"call","source":"other","page_path":"/setup-check"}'
```

Expected: `201`. This is exactly the request the public pages send (they use plain `fetch`, not supabase-js). Then:

```
curl -s "<project-url>/rest/v1/enquiry_taps?select=id" -H "apikey: <publishable-key>"
```

Expected: an error saying permission denied (not a list of rows). Then delete the test tap in SQL Editor: `delete from public.enquiry_taps where page_path = '/setup-check';`

### 4h. Enquiry forms and customer photos work for visitors but cannot be read

Also from a terminal, after step 5. Pick a new id (any lower-case UUID; `uuidgen | tr A-Z a-z` makes one) and use it in all three commands:

```
curl -s -o /dev/null -w "%{http_code}\n" -X POST "<project-url>/rest/v1/enquiries" -H "apikey: <publishable-key>" -H "Content-Type: application/json" -H "Prefer: return=minimal" -d '{"id":"<uuid>","type":"other","name":"Setup check","phone":"9719191710","page_path":"/setup-check","source":"setup_check"}'
```

Expected `201`. Reading it back must fail:

```
curl -s "<project-url>/rest/v1/enquiries?select=name,phone" -H "apikey: <publishable-key>"
```

Expected: permission denied, **no names or phone numbers**. Upload a small photo (any `.jpg` under 400 KB on your computer) to that enquiry, then try to read it back without logging in:

```
curl -s -w "\n%{http_code}\n" -X POST "<project-url>/storage/v1/object/enquiry-photos/<uuid>/1.jpg" -H "apikey: <publishable-key>" -H "Authorization: Bearer <publishable-key>" -H "Content-Type: image/jpeg" --data-binary @<some-photo.jpg>
curl -s -o /dev/null -w "%{http_code}\n" "<project-url>/storage/v1/object/public/enquiry-photos/<uuid>/1.jpg"
```

Expected: the upload answers `200`; the public read answers `400` (not found), never the photo. (If the upload is refused with "row-level security", tell the project lead: see "Customer photos" in `docs/data-contract.md` section 13.) Then log in to the admin, open the enquiry, check that the photo shows, and delete the enquiry there. Or in SQL Editor: `delete from public.enquiries where source = 'setup_check';` (the photo then goes with the next weekly job).

If the project only shows the new `sb_publishable_...` key, leave out the `Authorization` header in the upload; if it shows the legacy `anon` key (a long `eyJ...` text), keep both headers.

---

## Step 5. The keys (which one goes where)

Open **Project Settings**, then **API Keys** (menu names may differ slightly). Supabase has two styles of keys. A new project shows the newer style. Older projects show the older style. Either works with our code.

| Key | Looks like | Is it secret? | Where it goes |
|---|---|---|---|
| **Publishable key** (older name: `anon` key) | `sb_publishable_...` (older style: a very long text starting `eyJ`) | **No.** It is made to be public. It only works within the rules in step 4. | Cloudflare Pages, as `PUBLIC_SUPABASE_ANON_KEY`. Also in the local `.env` file on the project lead's laptop (the `.env` file is never committed). |
| **Secret key** (older name: `service_role` key) | `sb_secret_...` (older style: a very long text starting `eyJ`) | **Yes. Very secret.** It skips all the protection. | **Only** the weekly Worker (step 6), typed in at the prompt. **Never** in Cloudflare Pages, never in the website, never in a file, never in a chat. |
| Project URL | `https://<project-ref>.supabase.co` | No | Cloudflare Pages, as `PUBLIC_SUPABASE_URL`. The Worker's `SUPABASE_URL`. |

Cloudflare Pages settings (Cloudflare dashboard, Workers & Pages, the website project, Settings, Variables and secrets; menu names may differ slightly). Add these for **Production** (and for Preview if you use it):

| Name | Value |
|---|---|
| `PUBLIC_SUPABASE_URL` | the project URL |
| `PUBLIC_SUPABASE_ANON_KEY` | the publishable key |
| `PUBLIC_SITE_URL` | the live website address |

These names start with `PUBLIC_` and are built into the website when it is published. After changing them, **publish the site again** (trigger a new deploy) for the change to take effect.

If the secret key is ever shown by mistake (in a chat, a screenshot, a file in the project): tell the project lead at once. The fix is to create a new secret key in the same API Keys page and delete the old one.

---

## Step 6. The weekly job (Cloudflare Worker)

What it does, once a week, on Sunday at 3 AM Indian time: it pings the database so the free project does not go to sleep, removes products deleted more than 30 days ago (with their photos), removes leftover photo files, deletes customers' enquiry photos older than 90 days (the enquiries themselves are kept), and logs a warning if photo storage is nearly full. Its folder is `workers/weekly-job/`. Read the `README.md` inside it first; if it says something different from this page, **that README is newer and wins**.

Do this on the project lead's laptop, in the project folder. **Use the `npm run` commands below, not bare `npx wrangler ...`:** the project folder also has the website's own `wrangler.jsonc`, and wrangler picked that file up even from inside `workers/weekly-job/` when tested. The npm commands always pass `-c wrangler.toml`, so they act on the Worker and nothing else.

```
cd workers/weekly-job
npm install
npm test
npx wrangler login
```

`wrangler login` opens a browser. Sign in to the shop's Cloudflare account and allow it.

1. Open `workers/weekly-job/wrangler.toml` and set `SUPABASE_URL = "https://<project-ref>.supabase.co"` (not secret). Leave `ALERT_EMAIL_ENABLED = "false"`: the storage warning is **log only** for now. Save.
2. Store the secret key:

   ```
   npm run secret:set
   ```

   It asks you to paste the value. **Paste the Supabase secret key at that prompt and press Enter.** Nothing is saved on the laptop. (If wrangler asks whether to create the Worker first, say yes.)
3. Check the bundle without uploading anything: `npm run build:check`. It must list `SUPABASE_URL`, `STORAGE_WARN_MB` and `ALERT_EMAIL_ENABLED`, and say "dry-run: exiting now".
4. Deploy:

   ```
   npm run deploy
   ```

5. In the Cloudflare dashboard, open **Workers & Pages**, then `raghavmotors-weekly-job`, then **Settings**, then **Triggers** (menu names may differ slightly). You should see the schedule `30 21 * * 6`. That is Saturday 21:30 UTC, which is Sunday 3:00 AM in India. Under **Variables and secrets** you should see `SUPABASE_SERVICE_ROLE_KEY` listed as a secret (its value hidden).
6. Run it once now instead of waiting a week: in the Worker's page, use the option to trigger the schedule by hand (menu names may differ slightly), with **Logs** open. The run logs one line of JSON. Check `"ok":true` and that `subrequests` is a small number (at most 25; Cloudflare's free limit is 50).

The job, per run: 1 keep-alive read; `purge_old_data()` and deletion of the returned photo files (up to 1,000); `find_orphan_files()` and deletion of photo files older than a day that no product uses (up to 500); `find_expired_enquiry_photos()` and deletion of customer photos whose enquiry is over 90 days old or was deleted (up to 500); `storage_used_bytes()` (product and customer photos) with a warning in the log above 800 MB (1 MB = 1,000,000 bytes). Optional email alert: see `workers/weekly-job/README.md`; it is off and not needed now.

---

## Step 7. Loading the real catalogue

Not part of the setup, but this is where it goes: after the checks pass, the brother adds categories, brands, makes, models and products from the admin panel (or the spreadsheet import, later). Before the first real product, make sure the sample data is gone (step 2).

---

## Step 8. Keep the types in step with the real database

The file `src/lib/database.types.ts` was written by hand to match the migrations. Once the real project exists, compare it with what Supabase itself generates. On the project lead's laptop:

```
npx supabase login
npx supabase gen types typescript --project-id <project-ref> --schema public > /tmp/generated.types.ts
diff src/lib/database.types.ts /tmp/generated.types.ts
```

Differences that are expected: the hand-written file has comments, union types for text columns (such as `NotLiveReason` and `EnquirySource`), non-null view columns, optional trigger-filled columns, and helper types at the bottom. Differences in table names, column names, column types, nullability or function arguments are **not** expected. Send those to the project lead. Do not overwrite the hand-written file with the generated one without the lead's approval, because the site's code uses the extra types.

---

## Step 9. Check list after setup

Tick each one. Use the real website once it is live, or the Cloudflare preview address.

**Visitors**

- [ ] The home page shows the shop's name, phone, address and opening hours from the database.
- [ ] With sample data loaded: the home page shows featured products with photos; a product page opens; search for a part number finds it, with and without dashes.
- [ ] Products without a photo, hidden products and deleted products are not visible on the site, and not in search.
- [ ] Tapping WhatsApp or Call on a product adds one row to `enquiry_taps` (check as admin in the Table Editor), and the row has a clean `page_path` such as `/product/...`.
- [ ] The visitor checks in step 4g gave `201` and then a permission error.
- [ ] The visitor checks in step 4h: the enquiry saved (`201`), could not be read back, and the photo could not be opened without a login.
- [ ] Request a part from a phone with 2 photos: WhatsApp opens with the details and a link; the admin's link opens the enquiry, with both photos.
- [ ] Jump start from a phone: "Use my location" puts a Google Maps link in the WhatsApp message and in the admin enquiry; with location refused, a typed landmark works instead.

**Admins**

- [ ] The admin can log in at `/admin` on a phone.
- [ ] The second admin can log in too.
- [ ] A person with a login that is **not** in `admin_users` sees "This account has no admin access" and is signed out. (Test with a temporary third user, then delete that user in Authentication, Users.)
- [ ] "Forgot password" sends an email, and the link lets the admin set a new password.
- [ ] Add a product, add fitments, upload a photo, and it goes live. Hide it and it disappears from the site. Delete it, find it in "Recently deleted", restore it.
- [ ] The dashboard shows "Storage used" and the enquiry numbers.
- [ ] The Enquiries screen lists the test enquiries, newest first; status can be set to Contacted and Closed; the CSV export opens in Excel or Google Sheets with the phone numbers intact.

**Photos from the brother's iPhone** (from `storage.md`; test each one, with the brother's own phone)

- [ ] A photo taken with the camera.
- [ ] A photo from the photo library.
- [ ] A HEIC photo picked from the Files app.
- [ ] A 48 megapixel photo, if his phone takes them.
- [ ] A screenshot (PNG).
- [ ] A portrait (upright) photo, to check it is not sideways.
- [ ] After each upload, the product page shows a square photo and the file in Storage is about 150 KB or less.

**Weekly job**

- [ ] It has run at least once (either by hand in step 6, or on its Sunday schedule) with no error in the Cloudflare logs.
- [ ] After the first scheduled Sunday, the Supabase project still says "Active" (not "Paused").

**Before launch**

- [ ] Sample data is wiped (step 2) and `products` has only real products.
- [ ] No password or key is in the project folder: the project lead runs a search for `sb_secret`, `service_role` and `eyJ` in the repo and finds none (apart from words in this documentation).
- [ ] The database password is in the password manager, and the owner knows where it is.
- [ ] Test enquiries from the preview are removed (step 2, after the wipe), so the list starts with real customers.

---

## Later: things to know

- **The free plan pauses a project after about a week with no activity.** Visitors and the weekly job normally prevent this. If the site ever shows no products, check the Supabase dashboard first and click **Restore** if it is paused.
- **Free plan limits:** about 1 GB of photos (the dashboard's "Storage used" line watches it, product and customer photos together; customer photos stop being accepted at 300 MB) and 500 MB of database. The free plan has no automatic daily backups as far as we know, so keep a copy of the catalogue (a CSV export from the Table Editor now and then). Check Supabase's current plan page.
- **Changing the database later** means adding a **new** migration file, never editing the old ones (run that one file in the SQL Editor, and regenerate `supabase/setup/` so a new project gets it too). A new table also needs its own grants (see `docs/data-contract.md`, change 5).
- **Customers' details are personal data.** Names, phone numbers, emails and locations in `enquiries` are readable only by the two admins (and by the secret key, which only the weekly job has). The public key can add an enquiry but never read one. Do not export the list to shared folders or forward it; send offers only to customers who ticked "Send me offers" (`offers_ok`). Customer photos are deleted after 90 days; the rows stay until an admin deletes them. If the site is ever spammed, see `docs/data-contract.md` section 13, "Abuse".
- **The test copy on a laptop** (see "Local development backend" below) is for development only. It does not replace any of the checks above, because it has no real sign-in, no real Storage server and no real Supabase grants.
- **Taps of a product removed for good** (30 days after it was deleted) stay in the enquiry numbers, in the "no product" row.

---

## Local development backend (before and alongside the real project)

For building and testing the site and the admin without a Supabase project. Full detail: `scripts/local-backend/README.md`.

```
scripts/local-backend.sh start    # Postgres 16 + PostgREST v12.2.3 + a small gateway on http://127.0.0.1:54321
scripts/local-backend.sh env      # prints PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY for the site, and local test logins
scripts/local-backend.sh smoke    # 57 checks with the real supabase-js, including enquiries, customer photos and the real weekly Worker
scripts/local-backend.sh stop
```

- **Real:** the migrations, the seed (Part 1 and the SAMPLE catalogue), row protection, grants, triggers, functions, and PostgREST (the same server Supabase uses) answering at `/rest/v1`.
- **Stand-in:** logins (two fixed local users, `admin@local.test` and `visitor@local.test`, passwords printed by `env`; no invite or reset emails), Storage (files on disk, size and type limits copied from migrations 4 and 6, a grey SAMPLE PHOTO placeholder for any missing public photo). For the private `enquiry-photos` bucket the gateway runs the real `storage.objects` policies in Postgres as the caller, and makes signed URLs.
- **Shared:** several people may use the instance on port 54321 at once. `reset` and `stop` affect everyone. For your own tests run a private instance with `LB_DIR` and other ports (README).
- It is not a check of the real project: steps 4 and 9 above still have to be done there.
