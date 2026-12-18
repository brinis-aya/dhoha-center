# مركز ضحى — proposed website and management app

A job-application proposal for Charifa Zenagui (مركز ضحى للطب التكميلي، مستغانم), built by Aya Brinis. It is a **demo shared privately with the doctor**: pages carry `noindex`, a "proposal — not published" banner, and placeholder photos.

- Site: https://brinis-aya.github.io/dhoha-center/
- App: https://brinis-aya.github.io/dhoha-center/app/ (demo codes: doctor 1111, staff 2222)

- `index.html` is the public site, in Arabic (RTL) with a French switch. Its content comes from her public Facebook and Instagram. Features: line-art hero, flowing silk WebGL background, rotating 3D services wheel, booking-in-a-minute (sends a ready message on WhatsApp), Sunnah hijama countdown with calendar (.ics) reminders, session steps, before/after advice, FAQ and Facebook reviews. The Sunnah hijama days (the 17th, 19th and 21st of the Hijri month) are calculated automatically.
- `app/` is the management app: appointments, patient files, the till and the owner's dashboard.
- Run it locally with the `dhoha-site` entry in `.claude/launch.json`, on port 8796.
- Test it with `node app/journal.test.mjs`.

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

## Before real use (demo → online)

The demo keeps its data in the browser (localStorage), so a technical person could wipe it. To be truly tamper-proof, it has to move to a server:
1. Create a Supabase project **in the doctor's name, with her email**. She is the owner, not the employee.
2. Make the journal table insert-only with RLS: no `update` and no `delete` for anyone. The hash and the timestamp are computed by a database trigger.
3. Use one real login per person to replace the demo PINs (1111 and 2222).

`cabinet-lilyan/gestion/db.js` already has the Supabase-or-demo switch, and that pattern can be reused.

Patient files are health data, and Algerian law 18-07 applies to them.
