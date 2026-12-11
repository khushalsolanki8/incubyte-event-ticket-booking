# EventPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte Software Craftsmanship Assessment**, developed using strict **Test-Driven Development (TDD)**, clean layered architecture, PostgreSQL transactional integrity, and a responsive React + TypeScript UI.

---

## Key Features

### Authentication & Role-Based Access Control
- User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) with **bcrypt** password hashing and **JWT** authentication.
- Role-based authorization (`USER` and `ADMIN`), enforced on both Express API middleware and React Router guards (`ProtectedRoute`, `AdminRoute`).
- Registration strictly assigns the `USER` role to prevent client-side privilege escalation.

### Event Management (Admin & Discovery)
- **Public Discovery:** Browse upcoming events sorted chronologically (`GET /api/events`) and search/filter by event name, venue, category, date range, and price range (`GET /api/events/search`).
- **Admin Operations:** Create (`POST /api/events`), update (`PUT /api/events/:id`), delete (`DELETE /api/events/:id`), and atomically add seats (`POST /api/events/:id/add-seats`).
- **Integrity Guards:** Unique `eventCode` enforcement, future date validation, `Decimal(10, 2)` monetary precision, PostgreSQL `CHECK` constraints (`available_seats >= 0`, `ticket_price >= 0`), and `ON DELETE RESTRICT` protection when bookings exist.

### Ticket Booking & Cancellation (Concurrency-Safe)
- Atomic ticket booking (`POST /api/events/:id/book`) wrapped in a PostgreSQL Prisma transaction with conditional seat decrement (`available_seats >= quantity AND event_date > now`) to **prevent overbooking under simultaneous concurrent requests**.
- Captures and locks `totalPrice` at booking time (`Decimal(10, 2)`).
- View personal booking history (`GET /api/bookings/me`).
- Owner-only booking cancellation (`POST /api/bookings/:id/cancel`) that prevents double cancellation, blocks cancellation after an event has started, and atomically returns seats to the event pool.

### Modern Responsive Frontend
- Built with **React 19, TypeScript, Tailwind CSS v4, and React Router**.
- Clear loading, success, and error states, live ticket total preview, availability badges (`Only X left`, `Sold Out`, `Event Started`), and disabled booking buttons for sold-out or started events.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Node.js, Express 5, TypeScript, Zod |
| **Database & ORM** | PostgreSQL 18, Prisma ORM v6 |
| **Authentication** | bcrypt, JSON Web Tokens (JWT) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons |
| **Testing & Quality** | Vitest, Supertest, React Testing Library, `@vitest/coverage-v8`, oxlint |

---

## Project Structure

```text
incubyte-event-ticket-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # SQL migrations + PostgreSQL CHECK constraints
│   │   ├── schema.prisma        # User, Event, Booking models & indexes
│   │   └── seed.ts              # Idempotent dev Admin & sample events seed
│   ├── src/
│   │   ├── config/              # Env validation & Prisma singleton
│   │   ├── controllers/         # HTTP handlers & Zod request schemas
│   │   ├── middlewares/         # JWT auth, role guard, validation, error handling
│   │   ├── repositories/        # Prisma queries & atomic DB transactions
│   │   ├── routes/              # Express routers (/api/auth, /api/events, /api/bookings)
│   │   ├── services/            # Business rules & DTO mappers
│   │   ├── utils/               # AppError helper
│   │   ├── app.ts               # Express app configuration
│   │   └── server.ts            # Server entrypoint
│   └── tests/                   # Vitest + Supertest integration & concurrency tests
├── frontend/
│   ├── src/
│   │   ├── api/                 # Typed fetch client & API modules
│   │   ├── components/          # Reusable UI (Navbar, Modal, EventCard, SearchBar, etc.)
│   │   ├── context/             # AuthContext & session lifecycle
│   │   ├── pages/               # Events, Login, Register, MyBookings, AdminDashboard
│   │   ├── types/               # Shared TypeScript interfaces
│   │   └── utils/               # Currency & date formatters
│   └── tests/                   # Vitest + React Testing Library integration tests
├── docs/screenshots/            # Verified UI screenshots
└── prompts/                     # Unedited AI conversation history
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js** `v20+` (tested on `v24.12.0`) & **npm**
- **PostgreSQL** `v16+` (tested on `v18.3`)

### 1. Clone the Repository
```bash
git clone https://github.com/khushalsolanki8/incubyte-event-ticket-booking.git
cd incubyte-event-ticket-booking
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` based on `backend/.env.example`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/event_ticket_booking?schema=public"
JWT_SECRET="replace-with-a-strong-random-secret"
JWT_EXPIRES_IN="1d"
CORS_ORIGIN="http://localhost:5173"
```

Ensure the `event_ticket_booking` database exists in PostgreSQL, then run Prisma migrations and seed sample data:
```bash
npx prisma migrate deploy
npx prisma generate
npm run seed
```

Start the backend dev server:
```bash
npm run dev
```
Backend runs at `http://localhost:5000` (health check: `GET /health`).

### 3. Frontend Setup
Open a new terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite automatically proxies `/api/*` requests to `http://localhost:5000`.

### Default Seeded Demo Credentials (Local Development Only)
- **Admin:** `admin@eventpass.com` / `Admin@123`
- **Standard User:** Register a new account via `/register`

---

## API Endpoints Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | Authenticated | Fetch current user profile |
| `GET` | `/api/events` | Public | List upcoming events (ascending by date) |
| `GET` | `/api/events/search` | Public | Search by name, venue, category, date/price range |
| `POST` | `/api/events` | `ADMIN` | Create a new event |
| `PUT` | `/api/events/:id` | `ADMIN` | Update event details |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete event (blocked if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Atomically add seats to an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets inside a DB transaction |
| `GET` | `/api/bookings/me` | Authenticated | List current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel booking & return seats to pool |

---

## Screenshots

### Upcoming Events & Search Filters
![Upcoming Events Page](docs/screenshots/upcoming-events.png)

### Login Page
![Login Page](docs/screenshots/login.png)

### Ticket Booking Modal
![Ticket Booking Modal](docs/screenshots/book-tickets-modal.png)

### My Bookings & Cancellation
![My Bookings Page](docs/screenshots/my-bookings.png)

### Admin Dashboard
![Admin Dashboard Page](docs/screenshots/admin-dashboard.png)

---

## Test & Coverage Report

All automated tests were executed using **Vitest**, **Supertest** (against real PostgreSQL 18), and **React Testing Library**.

### Backend Test Suite (`cd backend && npm run test:coverage`)
- **Result:** **5 test files, 37 / 37 tests passed**
  - `tests/health.test.ts` — 2 tests (health endpoint & 404 fallback)
  - `tests/database.schema.test.ts` — 4 tests (unique constraints, `Decimal` precision, PostgreSQL `CHECK` constraints, `ON DELETE RESTRICT`)
  - `tests/auth.test.ts` — 11 tests (registration, role escalation guard, bcrypt verification, login, JWT expiry, `authenticate` & `authorizeRole`)
  - `tests/events.test.ts` — 12 tests (admin CRUD, upcoming sorting, multi-criteria search, invalid ranges, atomic `add-seats`, booking-linked delete block)
  - `tests/bookings.test.ts` — 8 tests (atomic booking, price locking, past-event & seat-limit guards, simultaneous `Promise.all` concurrency test, owner cancellation, double-cancel & started-event guards)
- **V8 Coverage (`All files`):**
  - **Statements:** `92.69%`
  - **Branches:** `73.20%`
  - **Functions:** `100%`
  - **Lines:** `92.59%`

### Frontend Test Suite (`cd frontend && npm run test:coverage`)
- **Result:** **1 test file, 7 / 7 tests passed** *(UI integration flows with mocked `fetch`)*
  - `tests/app.integration.test.tsx` — registration, login & error alerts, upcoming events & search, sold-out/started disabled states, ticket booking with `Authorization` header, booking cancellation, non-admin `/admin` route guard, and admin create/edit/delete/add-seats flows.
- **V8 Coverage (`All files`):**
  - **Statements:** `80.04%`
  - **Branches:** `72.18%`
  - **Functions:** `72.34%`
  - **Lines:** `80.65%`

### Live Full-Stack Integration Verification
- Executed an end-to-end live probe through the Vite dev server `/api` proxy (`http://localhost:5173`) to Express (`http://localhost:5000`) and PostgreSQL 18 covering **13 / 13 checks** (HTML serving, user registration/login, admin login, role authorization `403`, event creation, listing, searching, ticket booking, booking history, cancellation, seat addition, event editing, and deletion).

---

## My AI Usage

- **AI Assistant Used:** Antigravity IDE AI pair-programming assistant (powered by Gemini).
- **How AI Was Used:**
  - Acted as a senior-engineer mentor guiding me step by step across environment setup, PostgreSQL + Prisma schema design, strict TDD (Red -> Green -> Refactor) for authentication, event management, and transactional ticket booking, React + Tailwind frontend architecture, and end-to-end verification.
  - Helped scaffold boilerplate files, Zod validation schemas, Vitest/Supertest/React Testing Library suites, and documentation structure.
- **Human Review, Verification & Bug Fixes:**
  - Verified every command, PostgreSQL migration, and test output locally on Windows 11.
  - Caught and fixed real integration/UX issues during testing: PostgreSQL `23001` (`ON DELETE RESTRICT`) error mapping in `eventService.ts`, quantity input snapping in `BookTicketModal.tsx`, Admin login redirect timing in `LoginPage.tsx`, and TypeScript 7 `moduleResolution` compatibility in `tsconfig.json`.
  - Complete unedited conversation histories are archived in the [`prompts/`](prompts/) directory.
