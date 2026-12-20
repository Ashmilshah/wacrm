# Scheduling automation Wait steps with Supabase Cron

Automation **Wait** steps (and follow-ups built on them, such as a
"Lead has gone quiet" If/Else after a Wait) only continue when something
calls the drain endpoints on a schedule:

- `GET /api/automations/cron`
- `GET /api/flows/cron`

Both require the `x-cron-secret` header to equal `AUTOMATION_CRON_SECRET`
and return 503 until that variable is set. Vercel's Hobby plan only
allows daily cron jobs, which is too coarse for hour-level follow-ups,
so this guide runs the schedule from your Supabase database instead. It
is free and needs no extra service.

## 1. Store the secret in Supabase Vault

In the Supabase SQL editor:

```sql
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'automation_cron_secret',
  'x-cron-secret for /api/automations/cron and /api/flows/cron'
);

-- Read it once to copy into your hosting provider:
select decrypted_secret from vault.decrypted_secrets
where name = 'automation_cron_secret';
```

## 2. Set the same value on the app

Add `AUTOMATION_CRON_SECRET` with that value to your production
environment (on Vercel: Settings → Environment Variables, type Secret),
then deploy so the running app picks it up.

## 3. Schedule the calls

Enable the `pg_net` and `pg_cron` extensions (Database → Extensions, or
SQL below), then schedule both endpoints every 10 minutes. Replace the
host with your deployment's URL.

```sql
create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule('automations-cron', '*/10 * * * *', $$
  select net.http_get(
    url := 'https://YOUR-APP.example.com/api/automations/cron',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets
       where name = 'automation_cron_secret')),
    timeout_milliseconds := 30000)
$$);

select cron.schedule('flows-cron', '*/10 * * * *', $$
  select net.http_get(
    url := 'https://YOUR-APP.example.com/api/flows/cron',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets
       where name = 'automation_cron_secret')),
    timeout_milliseconds := 30000)
$$);
```

## 4. Check it works

```sql
select status_code, content, created
from net._http_response order by created desc limit 5;
```

`200` with `{"processed":…}` means the schedule is live. `503` means the
app doesn't have `AUTOMATION_CRON_SECRET` yet (or hasn't been redeployed
since it was added); `401` means the two values differ.

To stop it: `select cron.unschedule('automations-cron');` and
`select cron.unschedule('flows-cron');`.

Note: a free-tier Supabase project pauses after about a week without
activity, and a paused project runs no cron jobs.
