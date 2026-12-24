# THE STUDY CLUB

> **Your Space. Your Focus. Your Future.**

A premium student workspace combining an affordable reading library, student coworking space, innovation & project pods, study café, and career community.

---

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Axios, React Hook Form, Zod, Lucide React, TanStack Query
- **Backend:** Node.js, Express.js, TypeScript, MongoDB, Mongoose, JWT (Access + Refresh), bcryptjs, Zod, Helmet, CORS, Express Rate Limit, Swagger
- **Testing:** Vitest, React Testing Library, Supertest

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment
Copy `.env.example` to `.env` in both `server/` and `client/` (already pre-configured for local development).

### 3. Run Development Servers
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/v1`
- **Swagger Docs:** `http://localhost:5000/api/v1/docs`

### 4. Run Tests, Typecheck & Build
```bash
npm run typecheck
npm run test
npm run build
```

---

## Project Structure

```text
the-study-club/
├── client/          # React + Vite + TypeScript frontend
├── server/          # Express + TypeScript + Mongoose backend
├── shared/          # Shared roles & TypeScript types
├── docs/            # Architecture, API, Auth & Team guides
├── scripts/         # Utility scripts
├── tests/           # Cross-project test assets
├── .env.example
├── .gitignore
└── package.json
```

---

## Team Workflow

- `main` = production
- `develop` = integration
- Feature branches: `feat/auth`, `feat/public-website`, `feat/admin-dashboard`, `feat/student-dashboard`, `feat/manager-dashboard`, `feat/staff-dashboard`, `feat/booking`, `feat/membership`, `feat/payments`

See [docs/TEAM_CONTRIBUTION_GUIDE.md](docs/TEAM_CONTRIBUTION_GUIDE.md) for details.
