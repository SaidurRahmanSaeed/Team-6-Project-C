# EventFlow

## 1. What this project is

EventFlow is a full-stack event management web application built as coursework for the CSI_5_SFE Software Engineering module at London South Bank University (Team 6). Hosts can create and publish events, manage guest requests, check guests in via QR code, and see attendance summaries. Guests can browse events, request to join, track their RSVP status, and receive a personal QR entry ticket when confirmed. The app runs entirely in the browser with a Supabase backend and deploys to Vercel.

| Tool | Purpose |
|---|---|
| React 18 + Vite | Frontend framework and dev server |
| Tailwind CSS | Styling |
| Supabase | Database, authentication, real-time subscriptions |
| Zustand | Global client-side state |
| React Router v6 | Client-side routing |
| EmailJS | Transactional email from the browser |
| qrcode | QR code generation |
| Vitest + React Testing Library | Unit and integration tests |
| Playwright | End-to-end and accessibility tests |
| axe-playwright + jest-axe | WCAG 2.1 AA accessibility checks |
| Vercel | Deployment |

---

## 2. Key features

**For hosts**
- Create, edit, publish, and cancel events with capacity limits and optional cover images
- Choose event visibility: open (anyone can request) or invite-only (invited guests only)
- Review join requests and approve or reject them individually
- Invite guests by email for invite-only events
- Check guests in by scanning their personal QR ticket from a phone
- Real-time notification bell when new requests arrive
- Past events tab shows attendance summary table (confirmed, checked-in, utilisation %)

**For guests**
- Browse all published events on the landing page
- Request to join an event (goes to host for approval)
- Automatically join the waitlist if the event is full — promoted when a spot opens
- View all RSVPs on the My RSVPs page with status badges and cancellation options
- Personal QR entry ticket generated on confirmation — downloadable PNG
- Schedule-conflict warning when another confirmed event overlaps

**RSVP status flow**
```
guest requests → requested → host approves → confirmed → host scans → checked_in
                           → host rejects → declined
             → event full → waitlisted → spot opens → confirmed (auto-promoted)
```

---

## 3. What to install first (brand new PC)

### Node.js 20 LTS

1. Go to nodejs.org in a browser.
2. Click the button labelled **LTS** (Long Term Support).
3. Run the downloaded installer and keep all the default options.
4. Once it finishes, open any terminal (Command Prompt, PowerShell, or Terminal on Mac) and run:

```
node -v
npm -v
```

Both commands should print a version number. If they do, Node.js is installed correctly.

### VS Code

1. Go to code.visualstudio.com and download the installer for your operating system.
2. Run the installer and keep all defaults.


---

## 4. Getting the project onto your PC

**Option A — download as ZIP (no git required)**

1. Open the GitHub repository page in a browser.
2. Click the green **Code** button, then click **Download ZIP**.
3. Extract the ZIP to a folder on your PC (e.g. `Desktop/event-management-app`).
4. Open VS Code, go to File > Open Folder, and select the extracted folder.

**Option B — clone with git (if git is installed)**

```
git clone [repo URL]
```

Then open the cloned folder in VS Code.

---

## 5. Setting up environment variables

Copy `.env.example` to a new file called `.env.local` in the same folder. Then fill in each value.

```
cp .env.example .env.local
```

On Windows Command Prompt use:

```
copy .env.example .env.local
```

| Variable | What it is | Where to get it |
|---|---|---|
| VITE_SUPABASE_URL | The URL of your Supabase project | Supabase dashboard > Settings > API > Project URL |
| VITE_SUPABASE_ANON_KEY | The public anonymous API key | Supabase dashboard > Settings > API > anon public |
| VITE_EMAILJS_SERVICE_ID | ID of the email service you connected in EmailJS | EmailJS dashboard > Email Services |
| VITE_EMAILJS_TEMPLATE_HOST_ID | ID of the host notification email template | EmailJS dashboard > Email Templates |
| VITE_EMAILJS_TEMPLATE_GUEST_ID | ID of the guest email template | EmailJS dashboard > Email Templates |
| VITE_EMAILJS_PUBLIC_KEY | Your EmailJS public key | EmailJS dashboard > Account > General |
| VITE_APP_URL | The base URL of the running app | Use `http://localhost:5173` for local development |
| TEST_HOST_EMAIL | Email address of the test host account | The account you create in Supabase Auth (see Section 6) |
| TEST_HOST_PASSWORD | Password of the test host account | Whatever password you set when creating the account |
| TEST_GUEST_EMAIL | Email address of the test guest account | The account you create in Supabase Auth (see Section 6) |
| TEST_GUEST_PASSWORD | Password of the test guest account | Whatever password you set when creating the account |

`VITE_APP_URL` must be `http://localhost:5173` when running locally. Change it to your production Vercel URL after deploying.

---

## 6. Setting up Supabase

1. Go to supabase.com and create a free account.
2. Click **New project**, fill in a name and database password, and click Create. Wait about a minute for provisioning to finish.
3. In the left sidebar, click **SQL Editor**.
4. Run each migration file in order. Open each file from the `supabase/migrations/` folder, copy the entire contents, paste into the SQL Editor, and click **Run**.

| File | What it does |
|---|---|
| `001_initial_schema.sql` | Creates all four tables, RLS policies, and indexes |
| `002_fix_profiles_rls.sql` | Fixes profile read permissions for the auth flow |
| `003_add_event_type_waitlist.sql` | Adds `event_type` column and `waitlisted` RSVP status |
| `004_rename_pending_to_requested.sql` | Renames the old `pending` status to `requested` |

5. In the left sidebar, click **Table Editor** and confirm you can see four tables: `events`, `invitations`, `profiles`, `rsvps`.
6. Enable Realtime for the RSVP table so the notification bell updates live:
   - Go to **Database > Replication** in the sidebar.
   - Find the `rsvps` row and toggle it on under the `supabase_realtime` publication.

### Creating test accounts for E2E tests

The E2E tests need two real user accounts in your Supabase project:

1. In the Supabase sidebar, go to **Authentication > Users**.
2. Click **Invite user** (or **Add user**) and create an account with the email and password you put in `TEST_HOST_EMAIL` and `TEST_HOST_PASSWORD`.
3. Repeat for `TEST_GUEST_EMAIL` and `TEST_GUEST_PASSWORD`.
4. After each account is created, sign in to the app at `http://localhost:5173` with that account and complete registration so the `profiles` row is created. Set the host account role to **host** and the guest account role to **guest**.

---

## 7. Setting up EmailJS

1. Go to emailjs.com and create a free account.
2. In the dashboard, go to **Email Services** and click **Add New Service**. Connect your Gmail account and copy the Service ID into `VITE_EMAILJS_SERVICE_ID`.
3. Go to **Email Templates** and create two templates:

   **Host notification template** (sent to the host for multiple events):
   - Template ID goes into `VITE_EMAILJS_TEMPLATE_HOST_ID`
   - The `{{action_type}}` variable tells you which event triggered the email:
     - `host_rsvp_request` — a guest submitted a join request
     - `host_cancellation` — a confirmed guest cancelled their spot
   - Recommended variables to include in the template body: `{{host_name}}`, `{{guest_name}}`, `{{guest_email}}`, `{{event_name}}`, `{{event_date}}`, `{{event_venue}}`

   **Guest notification template** (sent to the guest for multiple events):
   - Template ID goes into `VITE_EMAILJS_TEMPLATE_GUEST_ID`
   - The `{{action_type}}` variable tells you which event triggered the email:
     - `guest_approved` — host approved the request
     - `guest_rejected` — host rejected the request
     - `guest_waitlist_confirmed` — guest placed on waitlist
     - `guest_waitlist_promoted` — guest promoted from waitlist to confirmed
     - `event_cancelled` — the event was cancelled
   - Recommended variables: `{{guest_name}}`, `{{guest_email}}`, `{{event_name}}`, `{{event_date}}`, `{{event_venue}}`, `{{qr_code_url}}`

4. Go to **Account > General** and copy the Public Key into `VITE_EMAILJS_PUBLIC_KEY`.

---

## 8. Running the project locally

Open a terminal in the project folder, then run:

```
npm install
```

This downloads all dependencies. It takes about a minute the first time.

```
npm run dev
```

This starts the development server. Open a browser and go to `http://localhost:5173`.

---

## 9. Running the tests

| Command | What it runs | Output location |
|---|---|---|
| `npm run test` | Unit and integration tests | Terminal |
| `npm run test:coverage` | Tests with coverage report | `coverage/index.html` |
| `npm run test:e2e` | End-to-end browser tests | `playwright-report/` |
| `npm run test:a11y` | Accessibility tests (WCAG 2.1 AA) | `playwright-report/` |
| `npm run test:regression` | Regression suite and exports log | `tests/regression/` |

E2E tests need the two test accounts described in Section 6. Without them, tests that require login will time out.

---



## 10. Test evidence for the university report

| Evidence file | Contents | Report section |
|---|---|---|
| `coverage/index.html` | Unit test coverage percentages | Testing — unit tests |
| `playwright-report/` | E2E and accessibility test results | Testing — E2E and accessibility |
| `tests/regression/regression-log.md` | Regression log table | Testing — regression |
| `tests/regression/regression-log.csv` | Same data as CSV | Testing — regression |

---

## 12. Project structure

```
event-management-app/
├── src/
│   ├── components/
│   │   ├── auth/          LoginForm, RegisterForm, ProtectedRoute
│   │   ├── events/        EventCard, EventForm, EventList, EventCapacityBadge
│   │   ├── guests/        GuestList, RSVPForm, InviteGuestsModal
│   │   ├── qr/            QRCodeDisplay, QRScanner
│   │   ├── notifications/ NotificationBell
│   │   └── ui/            Button, Modal, Navbar, Spinner
│   ├── hooks/             useAuth, useEvents, useGuests, useInvitations, useRSVP
│   ├── lib/               supabaseClient.js, emailjs.js
│   ├── pages/             LandingPage, DashboardPage, EventDetailPage,
│   │                      GuestCheckInPage, LoginPage, RegisterPage,
│   │                      MyRSVPsPage
│   ├── store/             authStore.js (Zustand)
│   └── utils/             qrCodeGenerator.js, dateHelpers.js, exportTestResults.js
├── supabase/
│   └── migrations/        001_initial_schema.sql
│                          002_fix_profiles_rls.sql
│                          003_add_event_type_waitlist.sql
│                          004_rename_pending_to_requested.sql
├── tests/
│   ├── unit/              Vitest component + hook + util tests
│   ├── integration/       Vitest + MSW Supabase interaction tests
│   ├── e2e/               Playwright browser tests
│   ├── accessibility/     axe-playwright WCAG 2.1 AA tests
│   ├── regression/        Regression suite + exportable log
│   └── helpers/           setupTests.js, mswServer.js, globalSetup.js, e2eHelpers.js
├── README.md
├── vercel.json
├── vite.config.js
├── vitest.config.js
└── playwright.config.js
```
