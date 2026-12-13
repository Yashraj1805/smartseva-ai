# स्मार्टसेवा AI · SmartSeva AI

**कम कागज़ी कार्रवाई। बेहतर शासन व्यवस्था।** *(Less paperwork. Better governance.)*

A Hindi-first workflow tool for Revenue Department officers in Uttar Pradesh who process **Income Certificate (आय प्रमाण पत्र)** applications. It shows each officer what to work on first, moves every file through a four-step process, offers AI help at each step, and keeps a complete history of each file. The officer makes every decision.

> Assessment / demonstration project. Not affiliated with the Government of Uttar Pradesh. All applicant data is fictional.

| | |
|---|---|
| **Live app** | https://frontend-mu-kohl-97.vercel.app |
| **API** | https://backend-production-e5648e1a.up.railway.app/api/health |
| **Stack** | React + TypeScript + Tailwind (Vercel) · Fastify + Prisma + PostgreSQL (Railway) · Google Gemini |

### Login credentials (demo)

| Role | Email | Password | What to try |
|---|---|---|---|
| **Officer** (start here) | `priya.singh@smartseva.gov.in` | `Officer@123` | Work queue, move files through the steps, AI help, decisions |
| Supervisor | `supervisor@smartseva.gov.in` | `Supervisor@123` | Jurisdiction-wide view, officer workload, reassignment |
| Admin | `admin@smartseva.gov.in` | `Admin@123` | Everything above, plus user management and the system-wide audit log |

The UI opens in Hindi. Use the **हिंदी / English** toggle in the header to switch.

| Dashboard: what needs attention first | Application: steps, AI help, history | On a phone |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![AI assistance](docs/screenshots/ai-assistance.png) | ![Mobile](docs/screenshots/mobile-dashboard.png) |

---

## Contents

1. [The problem and who it affects](#1-the-problem-and-who-it-affects)
2. [What the application does](#2-what-the-application-does)
3. [The workflow](#3-the-workflow)
4. [Where AI helps, and why](#4-where-ai-helps-and-why)
5. [Measuring impact, and why I think it will work](#5-measuring-impact-and-why-i-think-it-will-work)
6. [Main technical decisions](#6-main-technical-decisions)
7. [Running it locally](#7-running-it-locally)
8. [Testing](#8-testing)
9. [Deployment](#9-deployment)
10. [Security](#10-security)
11. [Limitations and next steps](#11-limitations-and-next-steps)
12. [Reference: data model and API](#12-reference-data-model-and-api)

---

## 1. The problem and who it affects

An income certificate is one of the most frequently requested certificates in UP. Students need it for scholarships and college admission, families need it for government schemes, and people need it for jobs. A delayed certificate can mean a missed scholarship deadline.

**How it works on the ground** (from public sources; see the note on sources below):

- The citizen applies on the **e-District UP** portal (`edistrict.up.gov.in`), or at a Tehsil / Jan Seva Kendra.
- The **Tehsildar's office** receives the file and sends it to the **Lekhpal**, the village-level revenue official, for field verification of residence and income against village records.
- The Tehsildar decides on the Lekhpal's report and digitally signs the certificate. The citizen downloads it from the portal or DigiLocker.
- Typical documents: Aadhaar, residence proof, income proof (salary slip, land records and so on, depending on occupation), a self-declaration or affidavit, and a photograph.

**Where it breaks down for the officer:**

- **Nothing tells them what is urgent.** Files are worked in arrival order, or whichever file a citizen chases in person. Files near or past their deadline are not visible until someone complains.
- **Document checking is manual and repetitive.** A file missing one document often travels back and forth, and each round adds days.
- **Every file is read from scratch.** The officer re-reads the whole application to write a review note or decision remarks, even for routine cases.
- **History is scattered** across a portal, paper files and phone calls. "Where is my application, and why was it returned?" is hard to answer.

**Who it affects:**

- Field and extension officers (Lekhpal and Tehsil staff), who carry the caseload, often working from a phone.
- Supervisors (Tehsildar / SDM-level), who need to see the backlog and balance workload.
- Citizens, who wait.

**Note on sources.** These are consistent secondary and aggregator sources, not the Revenue Department's own SOP. They disagree on fees (about ₹10–60), turnaround (about 7–30 days) and whether a Kanungo / Naib Tehsildar sits in every chain. The workflow below is deliberately a simplified model of this process, not a copy of the official internal procedure.
Sources: [services.india.gov.in](https://services.india.gov.in/service/detail/apply-for-income-certificate-uttar-pradesh) · [housing.com](https://housing.com/news/how-to-get-income-caste-or-residence-certificate-on-edistrict-up) · [citizennest.com](https://www.citizennest.com/guide/up-income-certificate-apply-online) · [indiafilings.com](https://www.indiafilings.com/learn/uttar-pradesh-income-certificate)

## 2. What the application does

Each of the five things the brief asks for maps to a specific screen:

| A worker should be able to… | Where in SmartSeva |
|---|---|
| **See pending applications and what needs attention first** | **Dashboard → "पहले इन पर ध्यान दें" (Attend to these first).** Open files are ranked by days pending against a 15-day service target, plus priority, plus status. Each file shows **why** it is ranked there: *समय-सीमा पार* (overdue), *समय-सीमा निकट* (due soon), *उच्च प्राथमिकता* (high priority), *सुधार हेतु लौटा* (returned), *निर्णय हेतु तैयार* (ready for decision). |
| **Move each application through the steps** (at least three) | **Application page.** A four-step progress bar (प्राप्त → दस्तावेज़ सत्यापन → समीक्षा → अंतिम निर्णय) and an "advance" button. The server will not let a file leave Document Verification until every required document is verified. |
| **Get AI assistance at each step** | **AI सहायता tab.** Five assistants, each tied to a step (see [§4](#4-where-ai-helps-and-why)). Results are in the officer's current language. |
| **Approve, reject or return, with the worker making the final call** | Approve or reject only at the Final Decision step; a reason is required to reject. Return for correction (reason required) from Document Verification or Review. AI never writes a decision; it cannot by design (see [§4](#4-where-ai-helps-and-why)). |
| **See a clear history of each application** | **इतिहास tab.** A timeline of every action: who did it, when, the old and new values, and the reason. Admins also get a system-wide audit log. |

Also included:

- Hindi as the default language, with full English, including dates in Indian format and amounts in Indian digit grouping (₹1,40,000).
- **Phone-first layout**: bottom navigation, card lists instead of wide tables, large touch targets.
- Role-based access: an officer sees only their own files, a supervisor sees their jurisdiction, an admin sees everything.
- Officer management and a reports page for supervisors.

## 3. The workflow

```
 प्राप्त            दस्तावेज़ सत्यापन           समीक्षा            अंतिम निर्णय
 RECEIVED  ──────►  DOCUMENT_VERIFICATION ──►  REVIEW  ───────►  FINAL_DECISION ──► स्वीकृत APPROVED
                          ▲                      │                               └─► अस्वीकृत REJECTED
                          └──── सुधार हेतु वापस / RETURNED (reason required) ◄──┘
```

| Step | Real-world equivalent | What the officer does | Rule enforced by the server |
|---|---|---|---|
| **1. Received** | File arrives at the Tehsil | Opens and triages the file | — |
| **2. Document Verification** | Desk check before field verification | Marks each checklist document Verified / Rejected / Missing | Cannot advance until **all 5 required documents** (Aadhaar, residence proof, income proof, affidavit, photo) are Verified |
| **3. Review** | Lekhpal's verification and report | Reviews the full file, checks anything flagged | Can return to step 2 with a reason |
| **4. Final Decision** | Tehsildar's decision | Approves, or rejects with a reason | The only step where a decision is possible; one decision per file (database-enforced) |

All transitions run server-side (`backend/src/modules/workflow/service.ts`) in one database transaction, together with the history and audit entries, so status and history can never disagree. Each transition re-checks the file's current state inside the transaction. If two people act on the same file at once, one succeeds and the other gets a clean `409 Conflict` instead of a silent overwrite.

## 4. Where AI helps, and why

The rule I designed around: **AI should remove re-reading and re-typing, never judgement.** Each assistant is placed at the step where that work actually happens:

| Step | Assistant | What it gives the officer | Why it helps there |
|---|---|---|---|
| Received | **Summary** (सारांश) | A short recap and key facts | Triage a file in seconds instead of reading the whole form |
| Document Verification | **Document check** (दस्तावेज़ जाँच) | Which checklist items look missing, and what to ask the citizen for | Catches missing documents before the file travels, which is the most common cause of returns |
| Review | **Inconsistency check** (असंगति जाँच) | Specific observations with a confidence level, e.g. *"₹1,40,000 for a 6-member family from a tea stall: verify"* | Points the field check at what actually needs verifying |
| Review | **Review assist** (समीक्षा टिप्पणी) | A structured note and questions to investigate | A starting point for the review note instead of a blank page |
| Final Decision | **Decision draft** (निर्णय मसौदा) | A neutral draft with points in favour and points of concern, **with no recommendation** | Faster remarks without nudging the outcome |

Where I chose **not** to use AI:

- **Ranking the work queue.** It is a simple, explainable score: days pending, priority, status. An officer can see exactly why a file is on top. An opaque model ranking would be harder to trust and harder to audit.
- **Deciding.** There is no AI "approve" or "reject" anywhere.

**How "the officer makes the final call" is enforced**, at every layer, not just in the UI:

- **Data**: `AISuggestion` and `Decision` are separate tables. No AI code path can write to `Decision` or to `Application.status`.
- **API**: the AI endpoints neither accept nor return an outcome. Decisions go through a separate endpoint that requires a logged-in officer.
- **Model output is validated**: every Gemini response is checked against a schema (Zod) before it is stored. `requiresHumanVerification` is forced to `true` whatever the model says. A missing disclaimer is filled in. Malformed output is discarded.
- **Prompts** instruct the model never to approve or reject, to mark uncertainty, and never to claim a document is genuine. The system only sees document metadata.
- **UI**: every result carries a disclaimer and a badge saying whether it came from Gemini or from the offline fallback.
- **Audit**: generating a suggestion and marking it reviewed are both logged, so you can tell whether an officer actually read a suggestion before deciding.

**Reliability.** An officer is waiting at the counter, so AI must never block the work:

- Each Gemini call has a 12-second timeout.
- If the primary model is overloaded (503 / 429), a backup model is tried (`GEMINI_MODEL` takes a comma-separated list).
- If Gemini is still unavailable, a deterministic offline assistant answers in the same language and is clearly badged as such. The workflow itself never depends on AI.

## 5. Measuring impact, and why I think it will work

### What to measure

The data needed for every metric below is already captured: timestamps on `Application`, `ApplicationHistory`, `AuditLog`, `AISuggestion` and `Decision`.

| Goal | Metric | How it is computed | Direction |
|---|---|---|---|
| Faster service | **Median days from submission to decision** | `Decision.createdAt − Application.submittedAt` | ↓ |
| Fewer missed deadlines | **% of decisions within the 15-day target**; count of open files past target | from the same timestamps; the dashboard already shows the live count | ↑ / ↓ |
| Fewer round-trips | **Return rate**: % of files ever returned for correction | history rows with `APPLICATION_RETURNED` | ↓ |
| Less officer time per file | **Minutes from opening Review to the decision** | history timestamps per stage | ↓ |
| AI actually useful | **Suggestion review rate**, and how often a draft was used in the decision | `AI_SUGGESTION_REVIEWED` / generated; `Decision.usedAiDraft` | ↑ |
| AI not over-trusted | Officer **overrides**: decisions that go against flagged concerns, sampled for quality audit | inconsistency findings vs. outcome | monitored |
| Fair workload | Open files per officer, spread across officers | Reports page | ↓ spread |

### How I would run it

1. **Baseline (2–4 weeks).** Record current turnaround and return rate for one or two Tehsils from e-District data.
2. **Pilot.** Roll out to one Tehsil and keep a comparable Tehsil as the comparison group. Compare the change in turnaround, on-time %, and return rate between the two (a difference-in-differences comparison).
3. **Qualitative check.** Short interviews with officers on whether the queue order matches their judgement, and which AI outputs they actually use. Drop assistants nobody uses.
4. **Guardrail.** Sample decisions for quality, so speed is not bought with worse decisions.

### Why I think it will work

- **It removes waiting, not just typing.** Most delay in a file is idle time between steps, not work time. A queue that puts overdue and nearly-due files on top attacks idle time directly. It also needs no behaviour change beyond "open the top file".
- **Catching missing documents early prevents the costliest delay.** A return-for-correction adds a full extra cycle, and the document check runs at exactly the point where that is still cheap to fix.
- **It is built for how these officers actually work:** Hindi first, on a phone, with explanations instead of a black box. Tools that require English, a desktop and trust in an opaque score tend not to be used.
- **It fails safe.** If AI is down, the officer still has the queue, the checklist and the workflow, so adoption does not depend on the model being perfect.

## 6. Main technical decisions

| Decision | Why |
|---|---|
| **TypeScript end-to-end** (React + Fastify) | One language and shared mental model across the stack; types catch contract mistakes between the API and the UI. |
| **PostgreSQL + Prisma**, all transitions in transactions | Workflow integrity matters more than anything else here: status, history and audit must never disagree. Enums for every closed set; a unique constraint guarantees one decision per file. |
| **Business rules on the server only** | Stage order, checklist gating, role and jurisdiction scoping are all in `workflow/service.ts` and `lib/rbac.ts`. The UI hiding a button is a convenience, not the control. |
| **AI behind a provider interface with fallback** (`backend/src/ai`) | Gemini today, swappable tomorrow. The offline provider keeps the app usable and testable without a key. |
| **Validate model output with Zod** | LLM output is untrusted input; a schema stops a bad response from reaching the database or crashing the UI. |
| **Explainable, rule-based priority score** (`backend/src/lib/sla.ts`) | Workers and auditors can see why a file is first. Easy to tune per district. |
| **Hindi-first i18n** (i18next) | Every string, including audit actions, AI output, dates and currency, follows the selected language. `<html lang>` is kept in sync for screen readers. Noto Sans Devanagari is loaded explicitly, and letter-spacing is never applied to Devanagari because it breaks conjuncts. |
| **Mobile-first layout** | Field staff work from phones: bottom navigation, card lists, no wide tables on small screens. |
| **Document metadata only** | Real file storage (S3, virus scanning, access control) is out of scope. The system never claims to verify authenticity. |
| **Vercel + Railway** | Free-tier friendly; the frontend is a static SPA, and the backend runs migrations automatically on every deploy. |

Code layout:

```
backend/src/
  modules/   auth · applications · documents · workflow · ai · history · dashboard · officers
  lib/       rbac.ts (authorization) · audit.ts (only writer of history/audit) · sla.ts (work queue scoring)
  ai/        prompts.ts · geminiProvider.ts (timeout, model fallback, schema validation) · mockProvider.ts · index.ts
frontend/src/
  pages/     Dashboard · Applications · ApplicationDetail · NewApplication · Reports · Officers · AuditLog · Settings
  features/application-detail/   Overview · Documents · AI Assistance · History tabs
  components/  Layout (sidebar + mobile nav) · WorkflowStepper · Badges · Common
  i18n/locales/  hi.json · en.json
```

## 7. Running it locally

**Prerequisites:** Node.js 20+ and PostgreSQL 14+ (Docker is easiest).

```bash
git clone https://github.com/Yashraj1805/smartseva-ai.git
cd smartseva-ai

# Database (skip if you already have PostgreSQL)
docker run -d --name smartseva-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smartseva -p 5432:5432 postgres:16-alpine

# Backend
cd backend
cp .env.example .env        # set DATABASE_URL and JWT_SECRET; GEMINI_API_KEY is optional
npm install
npx prisma migrate dev      # create the schema
npm run seed                # 5 demo users + 17 sample applications
npm run dev                 # http://localhost:4000

# Frontend (new terminal)
cd frontend
cp .env.example .env        # leave VITE_API_BASE_URL empty: Vite proxies /api to :4000
npm install
npm run dev                 # http://localhost:5173
```

With Docker Postgres, use `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smartseva?schema=public"`.

**Environment variables (backend)**

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | At least 16 characters; use a long random value in production |
| `CORS_ORIGIN` | yes in production | Comma-separated allowed frontend origins (default `http://localhost:5173`) |
| `GEMINI_API_KEY` | no | Leave empty to use the offline assistant only |
| `GEMINI_MODEL` | no | Comma-separated, in order of preference. Default `gemini-3.5-flash-lite,gemini-3.1-flash-lite` |
| `PORT` | no | Default 4000; Railway sets it automatically |
| `NODE_ENV` | no | With `production`, the seed script refuses to run unless `SEED_CONFIRM=DELETE_ALL_DATA` |

**Frontend:** `VITE_API_BASE_URL` is the backend origin (no `/api` suffix). Leave it empty locally.

## 8. Testing

```bash
cd backend  && npm test     # 52 tests, Prisma mocked, no database needed
cd frontend && npm test     # 23 tests, Vitest + Testing Library + jsdom
```

**Backend** (`backend/tests/`):

- Workflow rules: checklist gating, invalid transitions, returns, decision gating, double-decision refusal, and concurrent-change races.
- Role and jurisdiction scoping.
- Authentication (401 / 403) through Fastify `inject`.
- History and audit written together.
- AI fallback, including Hindi output from the offline provider.
- **Gemini provider**: backup model on 503, no retry on other errors, rejection of malformed output, and forced human verification.
- **Work-queue scoring**: overdue, due-soon, ranking, and reasons.

**Frontend:**

- Error-message mapping and the role-gated route guard.
- Hindi badge labels.
- Workflow stepper state and the SLA chip.
- Indian currency and date helpers.

Beyond unit tests, the deployed app was checked end-to-end:

- All three roles log in.
- Every AI endpoint returns live Gemini output in Hindi.
- CORS is restricted to the frontend origin.
- The main screens were reviewed in desktop and phone viewports with headless Chrome.

## 9. Deployment

| Part | Platform | Notes |
|---|---|---|
| Frontend | **Vercel** | Root `frontend/`. `vercel.json` rewrites all routes to the SPA. Env: `VITE_API_BASE_URL`. |
| Backend + DB | **Railway** | Service from `backend/` plus a Railway PostgreSQL. Start command `npx prisma migrate deploy && npm start` (set through `RAILPACK_START_CMD`), so migrations apply on every deploy. Env: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `JWT_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, `GEMINI_API_KEY`, `GEMINI_MODEL`. |
| Demo data | one-off | `railway ssh --service backend -- env SEED_CONFIRM=DELETE_ALL_DATA npx tsx prisma/seed.ts` (this **wipes** the database) |

`backend/render.yaml` is also included as a one-click alternative on Render.

## 10. Security

- Passwords are hashed with bcrypt. JWTs expire after 8 hours. Every request re-reads the user's role, jurisdiction and active flag from the database, so deactivation takes effect immediately.
- All authorization lives in `backend/src/lib/rbac.ts` and is checked server-side.
- Zod validates every request body.
- History and audit rows are written only by the server, inside the same transaction as the action. No endpoint can edit or delete them.
- CORS is limited to the configured frontend origins. The Gemini key exists only on the backend.
- The seed script deletes all data, so it refuses to run under `NODE_ENV=production` without an explicit confirmation flag.
- No real citizen data is used anywhere. The demo credentials are public by design and must not be reused.

## 11. Limitations and next steps

- **Documents are metadata only.** There is no real file upload or storage, so authenticity cannot be checked. Next: S3-style storage, plus OCR to pre-fill income and name, which the inconsistency check could then compare.
- **The 15-day target is an assumption** (public sources report 7–30 days). It is one constant in `backend/src/lib/sla.ts` and should come from the department's notified timeline.
- **The research is from secondary sources.** It should be validated with a Tehsil office before real use.
- **No citizen notifications.** SMS or WhatsApp updates on returns and decisions would cut follow-up visits.
- **No offline mode yet.** Field verification in low-connectivity areas would benefit from a PWA with queued actions.
- **The live Gemini language is prompt-based.** Hindi output is requested in the prompt and has been reliable in testing, but it is not guaranteed by a schema.
- **The Reports page aggregates on the client** (up to 100 files). At district scale this should move into the database.

## 12. Reference: data model and API

**Models** (`backend/prisma/schema.prisma`, UUID keys, enums for every closed set):

| Model | What it holds |
|---|---|
| `User` | Role (Admin / Supervisor / Officer) and jurisdiction |
| `WorkflowStage` | Bilingual stage names, order, required documents |
| `Application` | Applicant, purpose, income, stage, status, priority, assignment |
| `Document` | Metadata and verification status |
| `ApplicationHistory` | Per-file timeline |
| `AISuggestion` | Every AI result, separate from decisions, flagged `isMock`, with reviewed-by and reviewed-at |
| `Decision` | The only place an outcome is recorded; unique per application |
| `AuditLog` | Append-only, system-wide trail |

**API.** All paths are under `/api`. Every route except login needs `Authorization: Bearer <jwt>`.

| Endpoint | Who | Purpose |
|---|---|---|
| `POST /auth/login` · `GET /auth/me` · `POST /auth/logout` | — / any | Session |
| `GET /dashboard/overview` | any (scoped) | Counts, stage breakdown, **ranked attention queue with reasons**, recent activity |
| `GET /applications` · `POST /applications` · `GET/PATCH /applications/:id` | scoped | List (filter, search, paginate), create, view, update or reassign |
| `GET/POST /applications/:id/documents` · `PATCH …/documents/:docId` | assigned officer / admin | Document checklist |
| `POST /applications/:id/transition` | assigned officer / admin | `{ action: "ADVANCE" \| "RETURN", reason? }` |
| `POST /applications/:id/decision` | assigned officer / admin | `{ outcome: "APPROVED" \| "REJECTED", reason?, usedAiDraft? }` |
| `POST /applications/:id/ai/{summary,document-check,inconsistency,review,decision-draft}` | assigned officer / admin | `{ language: "hi" \| "en" }` |
| `GET /applications/:id/ai` · `PATCH …/ai/:id/review` | scoped | List suggestions, mark reviewed |
| `GET /applications/:id/history` | scoped | Timeline |
| `GET /workflow-stages` | any | Stage configuration |
| `GET /audit-logs` | admin | System-wide audit |
| `GET/POST /users` · `PATCH /users/:id` | admin (list: supervisor too) | User management |

---

### Five-minute walkthrough

1. Log in as the **Officer**. The dashboard shows the ranked queue. The top file is overdue and ready for a decision.
2. Open it. The progress bar shows step 4 of 4. Open **AI सहायता** and generate a summary and an inconsistency check: live Gemini output in Hindi, with confidence levels and a disclaimer. There is no approve button on this tab.
3. Back on **विवरण**, approve, or reject with a reason. The file locks.
4. **इतिहास** shows every step, who did it and when.
5. Open a file at **दस्तावेज़ सत्यापन** and try to advance. The server blocks it until every document is verified. Verify them, then advance.
6. Switch to **English**, then open the app on a phone-sized screen.
7. Log in as **Admin** and open the **ऑडिट लॉग** to see the same events system-wide.
