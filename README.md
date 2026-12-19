# مركز ضحى — proposed website and management app

A job-application proposal for Charifa Zenagui (مركز ضحى للطب التكميلي، مستغانم), built by Aya Brinis. It is a **demo shared privately with the doctor**: pages carry `noindex`, a "proposal — not published" banner, and placeholder photos.

- Site: https://brinis-aya.github.io/dhoha-center/
- App: https://brinis-aya.github.io/dhoha-center/app/ (demo codes: doctor 1111, staff 2222)

- `index.html` is the public site, in Arabic (RTL) with a French switch. Its content comes from her public Facebook and Instagram. Features: line-art hero, flowing silk WebGL background, rotating 3D services wheel, booking-in-a-minute (sends a ready message on WhatsApp), Sunnah hijama countdown with calendar (.ics) reminders, session steps, before/after advice, FAQ and Facebook reviews. The Sunnah hijama days (the 17th, 19th and 21st of the Hijri month) are calculated automatically.
- `app/` is the management app: appointments, patient files, the till and the owner's dashboard.
- Run it locally with the `dhoha-site` entry in `.claude/launch.json`, on port 8796.

## How the app makes theft visible

Everything is one **append-only journal** (`app/journal.js`). Each entry stores who did it and when, plus the SHA-256 hash of the entry before it.

- Nothing can be deleted or edited from the app. A mistake is fixed with a **reversal** that needs a written reason, and the reversal shows up as an alert for the owner.
- **Receipts are numbered in sequence.** A receipt can be sent to the patient over WhatsApp, so the patient also becomes a witness to the payment.
- The **daily close** compares the cash counted with the cash expected.
- **Alerts:**
  - a visit marked "came" with no receipt
  - a discount over 20%
  - a till that is short or over
  - a day that was never closed
  - stock that doesn't match the count
  - a broken hash chain
- **Roles:** staff only see Today, Till and Patients. The owner also sees the dashboard, the full log and the settings.

## Going live: connect the real database (Supabase, free) — about 10 minutes

While `app/config.js` is empty the app is a **demo**: sample data and the PINs 1111 / 2222, in that one browser. Real use needs the steps below. **The Supabase account must be the doctor's, with her e-mail** — she owns the data, not the developer.

1. Create an account at https://supabase.com, then **New project**. Region: **Frankfurt (eu-central-1)**. Keep the database password somewhere safe.
2. **SQL Editor → New query**: paste all of `app/schema.sql`, click **Run**.
3. **Authentication → Sign In / Providers**: turn **OFF** "Allow new users to sign up".
4. **Authentication → Users → Add user**: one user per person (e-mail + a long password, tick "Auto confirm"). Never share an account: the journal records who did what.
5. Back in the **SQL Editor**, with the real e-mails:
   ```sql
   insert into staff (user_id, name, role) select id, 'الدكتورة شريفة', 'owner' from auth.users where email = 'EMAIL_DOCTOR';
   insert into staff (user_id, name, role) select id, 'موظفة الاستقبال', 'staff' from auth.users where email = 'EMAIL_STAFF';
   ```
6. **Project Settings → API**: copy the **Project URL** and the **publishable / anon** key into `app/config.js`. **Never** the `service_role` / secret key.
7. Commit and push. The doctor logs in first and adds her services and prices in «الإعدادات».

## What protects the data online

- **The server seals every entry**, not the browser: number, time, author and SHA-256 are set by a database trigger. A cashier cannot backdate or sign as someone else.
- **No update, no delete, no truncate** on the journal, for anyone — not even from the Supabase dashboard (a trigger refuses). The browser re-checks every seal at login.
- **Staff accounts** cannot change prices or stock, nor mark an alert as seen. Accounts that are not in `staff` read and write nothing.
- **Nothing is "saved" only on screen**: if the internet drops, the form stays open with an error and nothing is recorded. The app needs a connection.
- **Three copies, all free**, so no company can take the data away:
  1. **Online** (Supabase) — the live database every device uses.
  2. **Local** — on a computer with Chrome or Edge, the doctor clicks «اختيار مجلد النسخة المحلية» once and picks a folder (ideally on an external disk). From then on a full sealed copy is written there after every operation, one file per day. If the header button turns red, one click re-allows it.
  3. **Nightly** — `backup/nightly.yml` in a *private* GitHub repository downloads the journal every night with a read-only login, re-checks every seal, and refuses a copy that got shorter. A failure sends an e-mail.
  Phones can't write to a folder; there «لوحتي → نسخة احتياطية» downloads the same file by hand.
- **Leaving Supabase** (it closes, charges, or locks the account): create any Postgres database, run `app/schema.sql`, then `node backup/restore.mjs copy.json > restore.sql` and run it. Numbers, times, authors and seals come back identical; `app/schema.test.mjs` performs this drill.
- **Inactivity pause**: a free Supabase project pauses after about a week without use (data is kept; "Restore" in the dashboard). Daily use keeps it awake.
- Tests: `node app/journal.test.mjs` and `node app/schema.test.mjs` (the second needs Docker; it runs `schema.sql` on a throwaway Postgres and tries to cheat).

Known limits: staff accounts can technically read the whole journal through the API (the "blind count" of the till is a screen rule); password resets are done by the doctor in Supabase › Authentication.

Patient files are health data, and Algerian law 18-07 applies to them.
