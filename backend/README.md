# LeetCode Backend API

Backend REST API for an online coding and DSA problem-solving platform built with Express, MongoDB (Mongoose), Redis, and Judge0.

## Tech Stack

- **Runtime:** Node.js (CommonJS)
- **Framework:** Express 5
- **Database:** MongoDB + Mongoose 9
- **Cache / Token Blocklist:** Redis 5
- **Auth:** JWT (`jsonwebtoken`) in HTTP-only cookies + `bcrypt`
- **Code Execution:** Judge0 via `axios`

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values:
   - `PORT` (defaults to `3000`)
   - `FRONTEND_URL` (defaults to `http://localhost:5173`)
   - `DB_CONNECT_STRING`
   - `JWT_KEY`
   - `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD`
   - `JUDGE0_URL` (defaults to `http://127.0.0.1:2358`)
   - `SKIP_JUDGE0` (`true` to skip reference-solution Judge0 verification during problem create/update)

## Scripts

- `npm start` — Run server (`node src/index.js`)
- `npm run dev` — Run server with file watching (`node --watch src/index.js`)
- `npm test` — Run unit tests (`node --test`)

## Route Groups

- `/user` — Registration, login, logout, admin registration, user profile & stats
- `/problem` — Problem CRUD (admin), problem listing/details, favorites
- `/submission` — Run visible tests, run custom input, submit code, submission history, solved problems
- `/discussion` — Problem discussion threads
- `/comment` — Comments on discussions
- `/admin` — Admin dashboard metrics, users list, submissions list & details
