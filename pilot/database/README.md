# Omex shared database (design, not yet created)

Goal: a task Shelby publishes (to a whole role or to one person) reaches that person's phone within seconds, and each person sees only their own tasks.

**Where:** a new Supabase project, separate from OMaaX, in a US region (us-east-1). Staff and candidate data never mixes with other apps.

**How the app uses it:** the app keeps its on-device copy (so it works with no signal) and syncs: on open it pulls the hotel's rows, every change is queued and pushed, and a live subscription on `tasks`, `roles`, `person_roles` and `alerts` updates open phones. The screens do not change.

**Who sees what** (row level security in `schema.sql`):
- Staff: their own person row, published tasks for their roles plus tasks given to them alone, their own runs, alerts sent to them.
- Managers (`is_manager`): everything in their hotel. Hiring data is manager-only.
- The safety word list is in the `lock_rules` table and a trigger forces Critical, so no app can lower a safety task.

**Staff sign-in (to decide):**
1. Hotel code + name + 6-digit PIN through one small server function. No per-login cost. Locks after 5 wrong tries; a manager resets it. Recommended for the pilot.
2. Text-message code to the person's phone. Needs a Twilio account and costs a few cents per code; easiest for staff, better when many hotels use it.

**Cost:** a new project is billed to the Supabase organization that holds OMaaX (Pro plan), around $10 a month for the smallest database. Supabase shows the exact quote before anything is created.
