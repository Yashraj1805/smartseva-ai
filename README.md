# SmartSeva AI

**Less paperwork. Smarter governance.**
सरकारी सेवाओं को सरल, तेज़ और पारदर्शी बनाएं।

A bilingual (Hindi/English) workflow management platform for field-level government officers in Uttar Pradesh, built around a single, concrete use case: **Income Certificate application processing**. This is a demonstration / assessment project. It is **not affiliated with, endorsed by, or connected to the Government of Uttar Pradesh** in any way, and all applicant data in it is synthetic.

---

## 1. Project Overview

Officers currently process Income Certificate applications through a mix of paper files and ad-hoc manual tracking. SmartSeva AI gives Admins, Supervisors, and Officers a single place to:

- Receive and track applications through a defined workflow (Received → Document Verification → Review → Final Decision).
- Verify submitted documents against a configured checklist.
- Use optional AI assistance (summaries, document checks, inconsistency flags, review notes, decision drafts) — strictly as suggestions, never as decisions.
- Keep an immutable, readable history of every important action for accountability.

**Affected users:** Revenue department field officers (Lekhpal/Tehsildar-equivalent roles in this demo's OFFICER role), their supervisors, and administrators who manage staff and oversight.

## 2. Research: The Real Income Certificate Process in Uttar Pradesh

I looked this up using public, third-party sources (official-services aggregators, state government service directories, and informational articles) rather than inventing a process. **I could not reach a single authoritative primary-source PDF or statute page that lists the full procedure end-to-end** — the sources below are consistent with each other but are secondary sources, not the Revenue Department's own published SOP. Treat the summary below as directionally accurate, not legally authoritative.

**What the sources agree on:**
- Application is filed online via the **e-District UP / e-Sathi portal** (`edistrict.up.gov.in`), or offline at the local Tehsil / Jan Seva Kendra.
- The application is reviewed by the **Tehsildar**, who sends it for field verification to the **Lekhpal** (village-level revenue official), who checks the applicant's claims against village land/residence records.
- On the Lekhpal's report, the **Tehsildar approves and digitally signs** the certificate, which can then be downloaded from the portal or DigiLocker.
- Typical identity/residence proof (Aadhaar, voter ID, ration card), an identity document, and a sworn affidavit of income are commonly requested; income-specific proof varies by occupation (salary slip/employer letter for salaried applicants, land records for farmers, etc.).
- In urban areas, some sources describe the SDM's office standing in for the Tehsil.

**What the sources disagree on (and which this project does not take a position on):** exact fees (reports range from ~₹10 to ~₹60), total turnaround time (reports range from ~7 to ~30 days), and whether a Naib Tehsildar/Kanungo sits in the approval chain in every Tehsil.

**What this project demonstrates instead:** a generic, configurable 4-stage digital workflow (Received → Document Verification → Review → Final Decision) and a document checklist (Aadhaar, Residence Proof, Income Proof, Affidavit, Photograph) that are **inspired by**, but deliberately simplified from, the real multi-office chain above. This is clearly a **demo workflow**, not a reproduction of the UP Revenue Department's actual internal SOP, and the application should not be used to make real legal or eligibility determinations.

Sources consulted (secondary/aggregator sites, not primary government SOP documents):
- https://services.india.gov.in/service/detail/apply-for-income-certificate-uttar-pradesh
- https://housing.com/news/how-to-get-income-caste-or-residence-certificate-on-edistrict-up
- https://www.citizennest.com/guide/up-income-certificate-apply-online
- https://www.indiafilings.com/learn/uttar-pradesh-income-certificate

## 3. Application Workflow (as implemented)

```
RECEIVED → DOCUMENT_VERIFICATION → REVIEW → FINAL_DECISION → (APPROVED | REJECTED)
                   ↑___________________________|
                   (RETURNED — sent back to Document Verification for correction)
```

- **Received**: application created, not yet assigned/worked on.
- **Document Verification**: the officer checks each uploaded document's metadata against the configured checklist and marks it Verified / Rejected / Missing. The system will not let an application advance out of this stage until every checklist document type is marked **Verified**.
- **Review**: officer reviews the complete file; optionally uses AI review assistance.
- **Final Decision**: the only stage where Approve/Reject is possible. A reason is required to reject.
- **Return for correction**: possible from Document Verification or Review; requires a reason, and resets the application to the Document Verification stage with status `RETURNED` so the officer (or applicant, outside this system) can fix the issue.

All of the above transition rules are enforced **server-side** (`backend/src/modules/workflow/service.ts`), inside a database transaction together with the history/audit write, so status and history can never become inconsistent.

**Concurrency safety:** every transition and decision re-checks the application's current state with a conditional `updateMany` *inside* the same transaction (not just the read taken before it started), so two concurrent requests racing against the same application resolve to one winner and one clean `409 Conflict` — never two silent, conflicting writes. A decision additionally has a database-level backstop: `Decision.applicationId` carries a `@@unique` constraint (migration `20261210000000_decision_unique_per_application`), so it is physically impossible for two `Decision` rows to exist for the same application, independent of the application-level guard above.

## 4. AI Functionality and Why It Helps

Officers spend real time re-reading long applications, cross-checking documents by hand, and writing review notes from scratch. The AI Assistance panel (visible per-application, only to the assigned officer or an admin) offers five narrowly-scoped features:

1. **Application Summary** — a short, factual recap of what the applicant submitted.
2. **Document Checklist Check** — compares document *metadata* (type/filename/status) against the configured checklist and flags apparently-missing types.
3. **Inconsistency Detection** — flags things worth double-checking (e.g. "unemployed" + a non-zero declared income), explicitly labelled as suggestions requiring human verification.
4. **Review Assistance** — a structured note plus a list of questions the officer should investigate before deciding.
5. **Decision Note Draft** — a neutral starting point for the officer's own write-up. It explicitly never states or implies an approval/rejection.

Why this is worth doing: it turns "re-read everything from scratch" into "review a short summary, confirm/refute two or three flagged items" — a plausible, if unmeasured, reduction in the time spent preparing a decision. See §11 for how that claim could actually be measured.

**Language:** every one of the five features respects the officer's current UI language. The frontend sends the active i18next language (`en` or `hi`) with each generation request; the backend validates it, forwards it into the Gemini prompt (an explicit instruction to respond in Hindi/Devanagari or English), and the mock fallback provider returns fully-translated Hindi strings of its own (not just English with a Hindi label) when `language: "hi"` is requested. A missing or malformed language value defaults safely to English rather than rejecting the request.

## 5. Human-in-the-Loop Decision Design

This is the most important design constraint in the system, enforced at multiple layers:

- **Data model**: `AISuggestion` and `Decision` are separate Prisma models. An AI suggestion is never written to `Application.status`, and there is no code path that lets an AI result touch the `Decision` table.
- **API contract**: none of the four `POST /api/applications/:id/ai/*` endpoints accept or return a decision outcome. `POST /api/applications/:id/decision` is a completely separate endpoint that only a human-authenticated officer/admin can call.
- **Prompting**: every Gemini prompt (`backend/src/ai/prompts.ts`) explicitly instructs the model that it must never approve/reject and must mark uncertain claims as suggestions, not facts.
- **UI**: every AI result is rendered inside a panel carrying a standing disclaimer, and mock-provider output is visibly badged **"Demo suggestion (Gemini API not configured)"** so an officer never mistakes a canned demo answer for a live model result.
- **Audit**: generating a suggestion and reviewing it are both separately recorded in the audit trail (`AI_SUGGESTION_GENERATED`, `AI_SUGGESTION_REVIEWED`), so there's a record of whether an officer actually looked at a suggestion before deciding.

## 6. Technical Architecture

```
frontend/   React 18 + TypeScript + Vite + Tailwind CSS
            React Router, TanStack Query, React Hook Form + Zod
            i18next (Hindi default, English toggle)

backend/    Node.js + TypeScript + Fastify
            REST API, @fastify/jwt auth, Zod validation on every endpoint
            Prisma ORM -> PostgreSQL
            AI service abstraction (Gemini, with an automatic mock fallback)
```

Backend module layout (`backend/src/modules/*`): `auth`, `applications`, `documents`, `workflow`, `ai`, `history`, `dashboard`, `officers` — each with its own Zod schemas, route handlers, and (where there's real logic) a `service.ts`. Shared concerns live in `backend/src/lib`: `rbac.ts` (authorization rules), `audit.ts` (the one place that writes history/audit rows), `prisma.ts`, `password.ts`.

AI lives in `backend/src/ai`: `types.ts` (shared result shapes), `prompts.ts` (prompt templates only — no business logic), `geminiProvider.ts`, `mockProvider.ts`, and `index.ts` which runs the preferred provider and **transparently falls back to the mock provider on any failure** (missing key, network error, malformed JSON).

## 7. Database Design

PostgreSQL via Prisma (`backend/prisma/schema.prisma`). All primary keys are UUIDs; all models carry appropriate indexes and foreign keys; enums are used for every closed set of values (`Role`, `ApplicationStage`, `ApplicationStatus`, `Priority`, `ApplicationPurpose`, `DocumentType`, `DocumentStatus`, `AISuggestionType`, `DecisionOutcome`, `HistoryAction`, `AuditAction`).

| Model | Purpose |
|---|---|
| `User` | Officers/Supervisors/Admins. Role + jurisdiction drive every authorization check. |
| `WorkflowStage` | Seeded configuration: bilingual stage names, order, and the document checklist required at Document Verification. |
| `Application` | The core record: applicant details, purpose, declared income, stage, status, assignment. |
| `Document` | Per-application document **metadata** (type, filename, verification status) — this demo does not store or process real uploaded files. |
| `ApplicationHistory` | The per-application activity timeline shown in the History tab. |
| `AISuggestion` | Every AI-generated result, kept **separate** from `Decision`, flagged `isMock`, with its own reviewed-by/reviewed-at fields. |
| `Decision` | The one and only place a human approval/rejection is recorded. |
| `AuditLog` | A system-wide, append-only audit trail (every `ApplicationHistory` event, plus login/user-management events) for the Admin Audit Log screen. |

Workflow transitions and decisions are written inside `prisma.$transaction(...)` together with their history/audit rows (`backend/src/modules/workflow/service.ts`, `backend/src/lib/audit.ts`), so a crash mid-write can never leave status and history out of sync.

## 8. API Documentation

All endpoints are prefixed `/api`. Protected endpoints require `Authorization: Bearer <jwt>` (obtained from `/auth/login`); the backend re-derives the user's role/jurisdiction from the database on every request rather than trusting the token payload alone.

| Method & Path | Auth | Notes |
|---|---|---|
| `POST /auth/login` | — | Returns `{ token, user }`. |
| `GET /auth/me` | any | Current user profile. |
| `POST /auth/logout` | any | Records a `LOGOUT` audit entry. |
| `GET /applications` | any | Paginated, filterable, **scoped by role** (Admin: all, Supervisor: own jurisdiction, Officer: assigned-to-them only). |
| `POST /applications` | any | Officers auto-assign themselves; only Admin/Supervisor may hand it to someone else, and only to an active officer in the same jurisdiction as the application. |
| `GET /applications/:id` | any (scoped) | 403 if outside your scope. |
| `PATCH /applications/:id` | assigned officer or admin | Reassignment is Admin/Supervisor-only, scoped to the Supervisor's own jurisdiction, and the target officer must be in the application's jurisdiction. |
| `GET/POST /applications/:id/documents`, `PATCH /applications/:id/documents/:documentId` | assigned officer or admin | Add/verify/reject document metadata. |
| `GET /workflow-stages` | any | Stage config + document checklist, used by the UI. |
| `POST /applications/:id/transition` | assigned officer or admin | `{ action: "ADVANCE" \| "RETURN", reason? }`. Enforces stage order and the document checklist; conditional-update guard returns `409` on a concurrent-modification race (see §3/§9). |
| `POST /applications/:id/decision` | assigned officer or admin | `{ outcome: "APPROVED" \| "REJECTED", reason?, usedAiDraft? }`. Only valid at Final Decision; reason required to reject; `409` (not `500`) on a second decision, enforced at the DB level by a unique constraint (see §3/§9). |
| `POST /applications/:id/ai/{summary,document-check,inconsistency,review,decision-draft}` | assigned officer or admin | `{ language?: "en" \| "hi" }`. Runs Gemini (or mock on failure/absence) in the requested language; stores the result as an `AISuggestion`. |
| `GET /applications/:id/ai` | view-scoped (assigned officer, same-jurisdiction supervisor, or admin) | List suggestions. |
| `PATCH /applications/:id/ai/:id/review` | assigned officer or admin | Mark a suggestion reviewed. |
| `GET /applications/:id/history` | any (scoped) | Read-only activity timeline. |
| `GET /audit-logs` | **Admin only** | System-wide audit trail, paginated/filterable. |
| `GET /dashboard/overview` | any | Role-scoped counts, stage breakdown, priority queue, recent activity. |
| `GET/POST /users`, `PATCH /users/:id` | Admin (list: Admin+Supervisor) | Officer/user management; `POST` returns `409` (not `500`) for a duplicate email, including a concurrent-signup race, via a DB-level unique-constraint catch. |

Every request body is validated with Zod before it touches the database; failures return `400` with field-level messages.

## 9. Security Considerations

- Passwords are hashed with bcrypt (`bcryptjs`), never stored or logged in plaintext.
- JWTs are short-lived (8h) and signed with a server-only secret; the backend re-checks the user's `active` flag and current role/jurisdiction from the database on every request, so a deactivated account or a role change takes effect immediately, not just after the token expires.
- **Every** authorization rule (who can view/act on which application, who can reassign, who can manage users, who can see the audit log) is enforced in `backend/src/lib/rbac.ts` and checked inside route handlers — the frontend hiding a button is a UX nicety, never the actual control.
- Audit/history records are only ever written by the server inside the same transaction as the action they describe; there is no endpoint that lets a client edit or delete them.
- CORS is restricted to the configured frontend origin(s).
- No API keys are ever sent to the frontend; the Gemini key lives only in backend environment variables and is called from the backend.
- No real citizen data is used anywhere in this repository; all seed data is fictional.
- **Seed-script safety guard**: `backend/prisma/seed.ts` deletes every row in every table before inserting demo data — correct for a disposable demo database, catastrophic against a real one. It now refuses to run when `NODE_ENV=production` unless the operator explicitly sets `SEED_CONFIRM=DELETE_ALL_DATA`, so an accidental `npm run seed` against a production deployment fails loudly instead of wiping real data. (Verified by actually running it with `NODE_ENV=production` — refused — then again with the confirmation flag set — proceeded.)
- **Document metadata, never authenticity.** This system never claims to have verified that an uploaded document is genuine — it only has filename/type/status metadata, never the actual file bytes (see §16). Every AI prompt and every mock-provider output says this explicitly ("AI cannot confirm document authenticity"), and the document add/verify UI copy itself notes that no real file is stored.

## 10. How Impact Could Be Measured

This repository does not claim to have measured any real-world improvement — it's a demo. If deployed and used, the following are concrete, already-instrumented indicators (via `ApplicationHistory`/`AuditLog` timestamps) that would let someone measure impact honestly:

- **Average application processing time**: `Decision.createdAt - Application.submittedAt`, grouped by jurisdiction or officer.
- **Pending backlog**: count of `status = PENDING` applications, and how many have been pending more than N days (`dashboard.needsAttention` already tracks a 10-day threshold).
- **Document return rate**: proportion of applications that ever entered `status = RETURNED`, as a proxy for how often first-time submissions were incomplete.
- **Officer workload**: applications currently assigned per officer (`Reports & Analytics` page).
- **Time spent preparing a review/decision note**: time between a `REVIEW_ASSISTANCE` or `DECISION_DRAFT` AI suggestion being generated and the subsequent `AI_SUGGESTION_REVIEWED` / decision event, compared across officers who do and don't use the AI panel.

## 11. Local Installation

**Prerequisites:** Node.js 20+, a PostgreSQL 14+ instance (local, Docker, or hosted).

```bash
# 1. Clone and install
git clone <this-repo>
cd smartseva-ai

# 2. Backend
cd backend
cp .env.example .env          # edit DATABASE_URL / JWT_SECRET
npm install
npx prisma migrate dev        # creates the schema
npm run seed                  # seeds demo users + 17 sample applications
npm run dev                   # http://localhost:4000

# 3. Frontend (new terminal)
cd ../frontend
cp .env.example .env          # VITE_API_BASE_URL can stay empty for local dev
npm install
npm run dev                   # http://localhost:5173
```

No PostgreSQL handy? The quickest option is Docker:
```bash
docker run -d --name smartseva-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smartseva -p 5432:5432 postgres:16-alpine
```
then set `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smartseva?schema=public"` in `backend/.env`.

Backend tests: `cd backend && npm test` (35 tests, no database required — see §14).
Frontend tests: `cd frontend && npm test` (17 tests, jsdom — see §14).

**Re-seeding an existing database:** `npm run seed` refuses to run if `NODE_ENV=production` (see §9); for local/demo use leave `NODE_ENV` unset or `development` and it behaves exactly as before.

## 12. Environment Variables

**backend/.env**

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. |
| `JWT_SECRET` | yes | Any string ≥16 characters; generate a long random one for real deployments. |
| `PORT` | no (default 4000) | |
| `CORS_ORIGIN` | yes | Comma-separated list of allowed frontend origins. |
| `GEMINI_API_KEY` | no | Leave empty to run entirely on the mock AI provider. |
| `GEMINI_MODEL` | no (default `gemini-1.5-flash`) | |
| `NODE_ENV` | no | Set to `production` in real deployments. When set, `npm run seed` refuses to run (it deletes all data) unless `SEED_CONFIRM=DELETE_ALL_DATA` is also set. |
| `SEED_CONFIRM` | no | Set to exactly `DELETE_ALL_DATA` to explicitly allow `npm run seed` to run with `NODE_ENV=production`. Never set this against a database holding real data. |

**frontend/.env**

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | no | Leave empty for local dev (Vite proxies `/api` to `localhost:4000`); set to the deployed backend URL in production. |

## 13. Demo Credentials

Seeded by `backend/prisma/seed.ts` — fictional people, not real officials.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smartseva.gov.in` | `Admin@123` |
| Supervisor | `supervisor@smartseva.gov.in` | `Supervisor@123` |
| Officer | `priya.singh@smartseva.gov.in` | `Officer@123` |

(Two more officer accounts exist from the seed — `amit.kumar@smartseva.gov.in` and `suman.yadav@smartseva.gov.in` — same `Officer@123` password.)

**These are demo-only credentials and must never be reused in a real deployment.** Before any non-demo deployment: (1) do not run `npm run seed` against the production database (it refuses to run under `NODE_ENV=production` unless explicitly overridden — see §1/§9/§12), (2) create real Admin/Supervisor/Officer accounts with strong, unique passwords via `POST /api/users` instead, and (3) rotate `JWT_SECRET` to a long random value distinct from the one in `.env.example`.

## 14. Testing

Backend (`backend/tests/`, Vitest, **35 tests, all passing**, no live database required — Prisma is mocked):
- `rbac.test.ts` — role-based scoping and view/act permission rules.
- `auth-integration.test.ts` — authentication (401 for no/invalid token) and role permission enforcement (403 for Officer hitting an Admin-only route), via Fastify's `.inject()`.
- `applications.service.test.ts` — application creation, application-number generation, history recording.
- `workflow.service.test.ts` — every transition rule (checklist gating, invalid transitions, return-for-correction, decision-stage gating, refusing a second decision) **plus two added-in-this-pass race-condition tests**: a `RETURN`/`ADVANCE` whose conditional `updateMany` guard matches zero rows (simulating a concurrent change) raises a `WorkflowError`, and the same for a concurrent decision.
- `audit.test.ts` — confirms one workflow event writes to **both** `ApplicationHistory` and `AuditLog` in the same call.
- `ai-fallback.test.ts` — Gemini success path, Gemini-failure-falls-back-to-mock path, Gemini-not-configured path, that the mock provider's output never contains a decision outcome, **and two added-in-this-pass language tests**: `mockProvider` with `language: "hi"` returns Devanagari text (asserted via a Unicode-range regex, not just "not English"), and `language: "en"` stays in English.

Run with `cd backend && npm test`.

Frontend (`frontend/src/**/*.test.ts(x)`, Vitest + `@testing-library/react` + jsdom, **17 tests, all passing** — added in this hardening pass; there was no frontend automated test suite before it):
- `lib/api.test.ts` — `workflowErrorTranslationKey` (maps 403/409/other-409/non-axios-error cases) and `extractErrorMessage` (string message, Zod field-error object, unrecognized-shape fallback), the two pure functions behind every workflow-error message shown in the UI.
- `components/Badges.test.tsx` — `StatusBadge`/`PriorityBadge`/`StageBadge`/`DocStatusBadge` render the correct Hindi label (the default UI language) for a representative value of each.
- `components/ProtectedRoute.test.tsx` — the role-gating route guard: shows a loading state instead of redirecting prematurely, redirects an unauthenticated user to `/login`, lets an allowed role through, redirects a logged-in-but-disallowed role to `/dashboard` (not `/login`), and lets any authenticated role through when no `roles` restriction is given.

Run with `cd frontend && npm test`. Config: `frontend/vite.config.ts` (`test.environment: 'jsdom'`, `test.globals: true`), setup file `frontend/src/test/setup.ts` (imports `@testing-library/jest-dom`).

**What was actually verified in this hardening pass, and how** (live run, not just unit tests — all of the following was executed against a real PostgreSQL 16 instance in Docker, the real Fastify backend, and the real Vite-served frontend, in this session):
- `npx prisma validate` and a real `prisma migrate deploy` of the new `Decision.applicationId` unique-constraint migration against a live database — applied cleanly, no data loss (the seed data at the time had no duplicate decisions to violate it).
- `npm run seed` with `NODE_ENV=production` and no override → **refused**, printed the expected message, exit without touching data; re-run with `NODE_ENV=production SEED_CONFIRM=DELETE_ALL_DATA` → **proceeded** normally.
- A 28-assertion live HTTP script (Python, `requests`, against the running backend) covering: login for all 5 demo accounts plus a rejected wrong-password attempt; `POST .../ai/summary` with `language: "hi"` returning a summary and disclaimer containing Devanagari characters (checked with a Unicode-range test, not a substring guess) and with `language: "en"` staying in English with the `DEMO MODE` disclaimer, and an omitted language defaulting cleanly to a `200`, not a `400`; approving a `FINAL_DECISION`-stage application then immediately attempting a second decision on it → **`409`, not `500`**; attempting a decision on an application that was already decided before the test ran → `409`; `GET .../ai` by an officer with no relationship to the application → `403`, by the assigned officer → `200`; `PATCH .../ai/:id/review` by an unrelated officer → `403`, by the assigned officer → `200`; creating an application with `assignedOfficerId` pointing at an officer in a different jurisdiction → `400`; a Supervisor attempting to reassign an application outside their own jurisdiction → `403`; reassigning an existing application to an officer in a different jurisdiction → `400`; creating a user with an email that already exists → `409` (not an unhandled `500`), while a genuinely new email still succeeds with `201`.
- A Playwright (headless Chromium) pass: logged in as the Officer `priya.singh@smartseva.gov.in`, opened an application, opened the AI Assistance tab, clicked "सारांश बनाएँ" (Generate Summary), and confirmed via a full-page screenshot that the newly generated suggestion renders entirely in Hindi/Devanagari in the live UI — summary, key facts, and disclaimer — while an older, previously-generated English suggestion on the same page correctly remains in English (demonstrating the language choice is per-request, not a retroactive UI-only translation).
- The database was re-seeded with `npm run seed` after this verification run so the repository's demo dataset is left in its normal, pristine state (not the post-test-decisions state).
- Backend `npm run build` (`tsc -p tsconfig.json`) and frontend `npm run build` (`tsc -b && vite build`) both completed with zero errors after all changes in this pass.

Beyond this pass, the broader multi-role UI walkthrough (dashboard, applications list/filter/search, all four detail tabs, new-application form, officer management, reports, audit log, settings/language toggle, and role-based redirects for `/officers` and `/audit-log`) was verified live in an earlier session of this same work, before this hardening pass began; it was not re-run screen-by-screen in this pass, since the pass's targeted Playwright check above re-confirms the specific screens its own changes touched (login, application detail, AI Assistance tab).

## 15. Deployment

**Status: this repository includes deployment configuration (`frontend/vercel.json`, `backend/render.yaml`) but the services have not actually been deployed to Vercel/Render by me** — doing so requires live accounts/credentials I was not given access to in this environment. What's been verified instead is a full local run against a containerized PostgreSQL instance (see §14).

To deploy it yourself:

**Backend → Render** (or Railway): the included `backend/render.yaml` provisions a free Postgres instance and a Node web service in one step via Render's Blueprint import ("New +" → "Blueprint", point it at this repo). It runs `prisma migrate deploy` on each deploy and generates `JWT_SECRET` automatically; set `CORS_ORIGIN` to your deployed frontend URL and `GEMINI_API_KEY` (optional) in the Render dashboard. Run `npm run seed` once via Render's shell if you want the demo data loaded. For Railway: create a Postgres plugin, deploy `backend/` as a service with the same environment variables, build command `npm install && npm run build && npx prisma migrate deploy`, start command `npm start`.

**Frontend → Vercel**: import the repo, set the project root to `frontend/`, and set `VITE_API_BASE_URL` to your deployed backend's URL. `frontend/vercel.json` handles the SPA rewrite so client-side routes work on refresh.

## 16. Known Limitations and Future Improvements

- **Document uploads are metadata-only, by design — this was not changed in the hardening pass.** There is no real file storage (e.g. S3), no actual file bytes are ever received or stored, and the system **never claims to have verified a document's authenticity** from this metadata — every AI prompt, the mock provider's output, and the "Add Document" form's own label state this explicitly. A real deployment would need real file storage, size/type validation at upload time, virus scanning, and access-controlled retrieval — none of which exists here, and none of which should be inferred from the current metadata-only document records.
- **Frontend automated tests now exist (17, added in this pass — see §14), but coverage is partial.** They cover the pure error-mapping helpers, role-gating route guard, and badge rendering — not yet the data-fetching feature components (`OverviewTab`, `DocumentsTab`, `AIAssistanceTab`, the applications list/filters) or the forms, which would need API mocking (e.g. MSW) to test well. The live Playwright pass (§14) continues to cover more of the actual user flows than the unit-test suite does.
- **Research in §2 is secondary-source only.** A real deployment should be validated directly against the UP Revenue Department / e-District UP team before being used for anything beyond demonstration.
- **No email/SMS notifications** to applicants about stage changes — out of scope for this assessment but a natural next feature.
- **Pagination-based aggregation on the Reports page** fetches up to 100 applications and aggregates client-side; a production version should aggregate in the database for large datasets.
- **Gemini-path language instruction is prompt-based, not schema-enforced.** The mock provider's Hindi output is fully deterministic and tested (§14), but the live Gemini path relies on an instruction inside the prompt ("respond in Hindi/Devanagari") rather than a hard constraint — a real deployment using a live Gemini key should spot-check this periodically, since an LLM can occasionally disregard a prompt instruction.
- **The seed-safety guard (§1/§9) checks `NODE_ENV` and an explicit confirmation flag; it does not inspect `DATABASE_URL` itself.** It cannot distinguish "a disposable staging database that happens to not set `NODE_ENV=production`" from "a real database someone forgot to configure `NODE_ENV` for." Treat the guard as a safety net against the common mistake (deploying with `NODE_ENV=production` and reflexively running the seed script), not as a substitute for never pointing this script at a database with real data.
- Per the user's own direction for this kind of project, more AI features (e.g. anomaly detection across an officer's whole caseload, not just one application) are a natural, explicitly-welcomed direction for future iteration rather than a one-off polish pass.

---

## Appendix: Demo Walkthrough Script (≈5 minutes)

1. **Login as Admin** (`admin@smartseva.gov.in` / `Admin@123`). Point out the Hindi-default UI, the language toggle, and the demo banner disclaiming official affiliation.
2. **Dashboard**: show the real counts (total/pending/approved/rejected/returned/needs-attention), the stage breakdown bars, and the priority queue.
3. **Applications → open a Document Verification-stage application.** Click "Advance to Next Stage" with documents unverified → show the server-enforced block message. Go to the Document Verification tab, verify each checklist document, go back, advance successfully.
4. **AI Assistance tab**: generate a Summary and a Document Check. Point out the "Demo suggestion" badge (no Gemini key configured) and the disclaimer — and that there is no approve/reject button anywhere on this tab.
5. **Advance to Review, then Final Decision; Approve** with a reason. Show the decision recorded and the application now locked from further edits.
6. **History tab**: show the full, chronological, human-readable timeline of everything that just happened.
7. **Log out, log in as the Officer** assigned to a *different* jurisdiction's application; try to open it directly by ID → 403/not visible, demonstrating jurisdiction/assignment scoping.
8. **Log in as Admin again → Audit Log**: show the same events from a system-wide view, and that an Officer account cannot reach this screen at all (redirected client-side, rejected 403 server-side).
