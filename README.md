# CodeForge Judge (NEXUS)

A full-stack online coding and Data Structures & Algorithms (DSA) judge platform built with React, Vite, Express 5, MongoDB, Redis, and Judge0.

Users can browse and filter algorithmic problems, write and test code in an integrated Monaco Editor across **C++**, **Java**, and **JavaScript**, run custom inputs, submit against hidden test cases, participate in problem discussions, and track their progress. Administrators get a role-protected management console for problems, users, and submissions.

---

## Features

### Coding Workspace & Judge Execution
- **Multi-language Monaco Editor:** Integrated `@monaco-editor/react` workspace supporting **C++** (Judge0 ID `54`), **Java** (Judge0 ID `62`), and **JavaScript** (Judge0 ID `63`), pre-populated with per-problem starter code.
- **Three Execution Modes:**
  - **Run Visible Tests:** Executes against sample test cases and reports pass/fail counts.
  - **Custom Test Runner:** Runs code against user-provided `stdin` and returns `stdout`, errors, runtime (ms), and memory (KB).
  - **Submit Solution:** Grades against hidden test cases in Judge0 batches and persists verdict (`accepted`, `wrong`, `tle`, `runtime_error`, `compile_error`, `error`), runtime, memory, and passed test counts.

### Authentication & Guest Access
- **Cookie-Based JWT Auth:** Passwords hashed with `bcrypt` and validated for strength (`validator.isStrongPassword`), with signed JWTs stored in `httpOnly` cookies.
- **Redis Token Blocklist:** Logging out invalidates the active JWT in Redis until its expiration timestamp.
- **One-Click Guest Sessions:** Visitors can start a temporary 3-hour guest session (`POST /user/guest`) with automatic MongoDB TTL cleanup (`expiresAt` index) for both guest accounts and their submissions. Guest accounts can run and submit code while discussions/comments remain read-only.
- **Cross-Origin Deployment Ready:** Automatically switches auth cookies to `sameSite: "none"` and `secure: true` under HTTPS / production environments.

### Problem Discovery, Profile & Community
- **Problem Catalog & Bookmarks:** Filter problems by search query, difficulty (`easy`, `medium`, `hard`), tag, solved status, and favorites, with pagination support.
- **User Profile & Analytics:** Displays total solved problems, difficulty breakdown, acceptance rate, recent submissions, daily submission activity map, and full submission detail views (`/submission/:submissionId`).
- **Discussions & Comments:** Problem-scoped discussion threads (`5–2000` chars) and nested comments (`1–1000` chars) with author and admin deletion controls.

### Admin Console & Rate Limiting
- **Role-Protected `/admin` Panel:** View platform metrics (users, admins, problem difficulty breakdown, submission verdicts), create/edit/delete problems (with cascading cleanup of related submissions, discussions, comments, and user references), manage user roles or suspend/activate accounts, and inspect all submissions.
- **Judge0 Reference Verification:** Creating or updating a problem verifies every reference solution against its visible test cases via Judge0 (can be bypassed during local seeding with `SKIP_JUDGE0=true`).
- **Redis Rate Limiting:** Fixed-window rate limiters guard guest session creation (`10` requests / `15 min` per IP) and code execution endpoints (`20` requests / `60s` per user).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 4, DaisyUI 5, Monaco Editor, React Hook Form, Zod, Axios, Zustand |
| **Backend** | Node.js (CommonJS), Express 5, Mongoose 9, Redis 5, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `validator`, `axios` |
| **Database & Cache** | MongoDB, Redis |
| **Code Execution** | Judge0 (batch submission & polling API) |
| **Testing & Tooling** | Node.js built-in test runner (`node --test`), ESLint 10, Vercel SPA rewrite config |

---

## Project Structure

```text
LeetCode-Clone/
├── backend/
│   ├── src/
│   │   ├── config/          # MongoDB (db.js) & Redis (redis.js) connections
│   │   ├── controllers/     # Auth, problems, submissions, discussions, comments, admin
│   │   ├── middleware/      # JWT/admin auth guards & Redis rate limiters
│   │   ├── models/          # Mongoose schemas (User, Problem, Submission, Discussion, Comment)
│   │   ├── routes/          # Express route modules
│   │   ├── utils/           # Judge0 batch client, cookies, validators, pagination/ID helpers
│   │   └── index.js         # Express app setup & startup sequence
│   ├── tests/
│   │   └── app.test.js      # Unit tests (node --test)
│   ├── .env.example
│   ├── package.json
│   └── README.md
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/      # Navbar, ProblemCard
    │   ├── layouts/         # MainLayout
    │   ├── pages/           # Home, Problems, Problem workspace, Profile, SubmissionDetails, Auth
    │   │   └── admin/       # Admin dashboard, problem CRUD, user & submission management
    │   ├── services/        # Axios client (api.js)
    │   ├── App.jsx          # User and admin route definitions
    │   └── main.jsx
    ├── .env.example
    ├── eslint.config.js
    ├── package.json
    ├── vercel.json          # SPA fallback rewrite for Vercel deployment
    └── vite.config.js
```

---

## Prerequisites

- **Node.js** (v20+ recommended for `node --watch` and `node --test`)
- **MongoDB** (local instance or MongoDB Atlas URI)
- **Redis** (local or hosted instance for token revocation and rate limiting)
- **Judge0** instance (e.g., self-hosted on `http://127.0.0.1:2358` for running and grading code)

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Alien-X-10/codeforge-judge.git
cd codeforge-judge
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file in `backend/` based on [`backend/.env.example`](backend/.env.example):

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | Port for the Express server |
| `NODE_ENV` | No | `development` | Set to `production` to enforce HTTPS cross-origin cookies |
| `FRONTEND_URL` | No | `http://localhost:5173` | Allowed CORS origin (also influences HTTPS cookie detection) |
| `DB_CONNECT_STRING` | **Yes** | — | MongoDB connection string |
| `JWT_KEY` | **Yes** | — | Secret key used to sign/verify JWT cookies |
| `REDIS_HOST` | **Yes** | — | Redis server hostname |
| `REDIS_PORT` | **Yes** | — | Redis server port |
| `REDIS_USERNAME` | No | — | Redis ACL username (if required) |
| `REDIS_PASSWORD` | No | — | Redis password (if required) |
| `JUDGE0_URL` | No | `http://127.0.0.1:2358` | Base URL for your Judge0 instance |
| `SKIP_JUDGE0` | No | `false` | Set to `true` to bypass Judge0 validation when creating/updating problems |

Start the backend server:

```bash
# Development (with file watching)
npm run dev

# Production
npm start
```

### 3. Frontend Setup

Open a second terminal from the repository root:

```bash
cd frontend
npm install
```

Create a `.env` file in `frontend/` based on [`frontend/.env.example`](frontend/.env.example):

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No | `http://localhost:3000` | Backend API base URL used by Axios (`withCredentials: true`) |

Start the frontend development server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173` and the backend API at `http://localhost:3000`.

---

## Scripts & Testing

### Backend (`backend/`)
- `npm run dev` — Start Express server with `node --watch src/index.js`
- `npm start` — Start Express server with `node src/index.js`
- `npm test` — Run backend unit test suite (`node --test`) in `backend/tests/app.test.js`

### Frontend (`frontend/`)
- `npm run dev` — Start Vite development server
- `npm run build` — Build production bundle into `frontend/dist`
- `npm run lint` — Run ESLint across the frontend
- `npm run preview` — Preview the built production bundle locally

---

## API Endpoints Overview

All routes are mounted directly on the Express server in `backend/src/index.js`:

| Group | Endpoints | Description |
| :--- | :--- | :--- |
| **Auth & Profile (`/user`)** | `POST /register`, `POST /login`, `POST /guest`, `POST /logout`, `POST /admin/register`, `GET /profile` | Account registration, login, 3-hour guest sessions, logout token revocation, admin signup, user profile & activity stats |
| **Problems (`/problem`)** | `GET /getAllProblem`, `GET /problemById/:id`, `POST /create`, `PUT /update/:id`, `DELETE /delete/:id`, `GET /favorites`, `POST /favorite/:id`, `DELETE /favorite/:id` | Problem listing/details, admin problem CRUD, and user favorite bookmarks |
| **Submissions (`/submission`)** | `POST /run/:id`, `POST /run-custom/:id`, `POST /submit/:id`, `GET /solved-problems`, `GET /my`, `GET /:submissionId` | Visible test runner, custom stdin runner, hidden test grader, solved list, and submission history |
| **Discussions (`/discussion`)** | `GET /problem/:problemId`, `POST /`, `DELETE /:discussionId` | Create, list, and delete problem discussion threads |
| **Comments (`/comment`)** | `GET /discussion/:discussionId`, `POST /`, `DELETE /:commentId` | Create, list, and delete comments on discussion threads |
| **Admin (`/admin`)** | `GET /dashboard`, `GET /users`, `GET /users/:userId`, `PATCH /users/:userId/role`, `PATCH /users/:userId/status`, `DELETE /users/:userId`, `GET /submissions`, `GET /submissions/:submissionId` | Dashboard metrics, user role/status moderation, and platform-wide submission inspection |

---

## Frontend Routes

- **User Routes:** `/` (Home), `/login`, `/register`, `/problems`, `/problem/:id`, `/profile`, `/submission/:submissionId`
- **Admin Routes** (guarded by `AdminProtectedRoute`): `/admin`, `/admin/problems`, `/admin/problems/create`, `/admin/problems/:id/edit`, `/admin/users`, `/admin/submissions`, `/admin/submissions/:submissionId`

---

## Deployment Notes

- **Frontend (Vercel):** [`frontend/vercel.json`](frontend/vercel.json) includes a catch-all rewrite to `/index.html` so React Router client-side routes work on page refresh. Set `VITE_API_URL` to your deployed backend URL.
- **Backend:** Set `NODE_ENV=production` and `FRONTEND_URL=https://<your-frontend-domain>` so Express (`trust proxy: 1`) issues cross-origin cookies with `secure: true` and `sameSite: "none"`.

---

## License

Backend package is configured under the **ISC** license (see `backend/package.json`).
