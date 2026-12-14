# TodoApp

A full-stack, account-based todo list. Each user can register, log in, and manage a private list of todos.

The project is split into a TypeScript/Express API and a React/Vite single-page app, with MongoDB for persistence.

## Features

- Register and log in with a username and password.
- JWT-based sessions with a 1-hour default lifetime.
- Private todo lists: every read and write is scoped to the authenticated user.
- Create, rename, complete, reopen, and delete todos.
- Delete all todos for the current account.
- Optimistic UI updates with rollback when a request fails.
- Responsive Bootstrap UI, toast notifications, loading and empty states.
- API validation, rate limiting on auth endpoints, and centralized error handling.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7, React-Bootstrap 2, Bootstrap 5, Vite 8 |
| Backend | Node.js 24, Express 5, TypeScript 7, Zod 4 |
| Database | MongoDB, Mongoose 9 |
| Auth | bcrypt 6, JSON Web Tokens (HS256) |
| Testing | Vitest, Testing Library, Supertest, mongodb-memory-server |

Both `todo-backend` and `todo-frontend` report **0 vulnerabilities** with `npm audit`.

## Repository layout

```text
TodoApp/
├── todo-backend/
│   ├── src/
│   │   ├── app.ts                 # Express app factory
│   │   ├── index.ts               # Process bootstrap + graceful shutdown
│   │   ├── config/                # Environment validation
│   │   ├── controllers/           # HTTP request/response handling
│   │   ├── db/                    # MongoDB connection helpers
│   │   ├── middleware/            # Auth, validation, rate limit, errors
│   │   ├── models/                # Mongoose models
│   │   ├── routes/                # API route definitions
│   │   ├── scripts/               # One-off database migrations
│   │   ├── services/              # Business logic
│   │   ├── types/                 # Shared TypeScript types
│   │   ├── utils/                 # AppError and other helpers
│   │   └── validation/            # Zod request schemas
│   └── tests/                     # API integration tests
├── todo-frontend/
│   ├── src/
│   │   ├── components/            # NavBar, TodoItem, form, route guard
│   │   ├── context/               # AuthProvider / useAuth
│   │   ├── hooks/                 # useTodos
│   │   ├── lib/                   # API client, storage, validation
│   │   ├── pages/                 # Home, Login, Register, NotFound
│   │   ├── styles/                # Global styles
│   │   └── test/                  # Component and client tests
│   └── nginx/                     # Production static-server config
├── docker-compose.dev.yml
└── .github/workflows/build.yml
```

## Running locally

### Docker (recommended for development)

```bash
docker compose -f docker-compose.dev.yml up --build
```

- Frontend: <http://localhost:3001>
- API: <http://localhost:8081/api>
- MongoDB: `localhost:27017`

The compose file supplies a development-only `JWT_SECRET`. Override it with the
`JWT_SECRET` environment variable when needed.

### Without Docker

Start a MongoDB instance, then:

```bash
# Terminal 1 — API
cd todo-backend
export TODO_MONGO_URI="mongodb://localhost:27017/todoapp"
export JWT_SECRET="replace-this-with-a-long-random-string-of-32-or-more-chars"
export PORT=8081
npm ci
npm run dev

# Terminal 2 — web app
cd todo-frontend
npm ci
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:8081` by default. Set
`VITE_API_PROXY` to point somewhere else.

## Environment variables

### Backend

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `TODO_MONGO_URI` | yes | — | MongoDB connection string. |
| `JWT_SECRET` | yes | — | Signing secret; at least 32 characters. |
| `PORT` | no | `80` | HTTP port. |
| `NODE_ENV` | no | `development` | `development`, `test`, or `production`. |
| `JWT_EXPIRES_IN` | no | `1h` | Token lifetime (jsonwebtoken/ms format). |
| `BCRYPT_ROUNDS` | no | `12` | Password hashing cost. |
| `CORS_ORIGINS` | no | empty | Comma-separated allowed origins. Same-origin by default. |
| `TRUST_PROXY` | no | `1` in production, `0` otherwise | Number of trusted reverse-proxy hops. |

### Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_PROXY` | `http://localhost:8081` | Dev-server proxy target for `/api`. Not used in production builds. |

## API

Base path: `/api`. Authenticated routes expect `Authorization: Bearer <token>`.

### Auth

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | no | Create an account and return a token. |
| `POST` | `/api/auth/login` | no | Log in and return a token. |
| `GET` | `/api/auth/me` | yes | Return the current user. |

Registration payload:

```json
{ "username": "alice", "password": "correct horse battery" }
```

Successful auth response:

```json
{
  "token": "<jwt>",
  "user": {
    "id": "…",
    "username": "alice",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

Usernames are 3–32 characters and may contain letters, numbers, `.`, `_`, and
`-`. New passwords must be 8–72 characters.

### Todos

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/todos` | List the current user’s todos, newest first. |
| `POST` | `/api/todos` | Create a todo (`{ "title": "…" }`). |
| `DELETE` | `/api/todos` | Delete all of the current user’s todos. |
| `GET` | `/api/todos/:id` | Get one todo. |
| `PATCH` | `/api/todos/:id` | Update `title` and/or `completed`. |
| `DELETE` | `/api/todos/:id` | Delete one todo. |

Todo shape:

```json
{
  "id": "…",
  "title": "Buy milk",
  "completed": false,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

Errors use a consistent shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid data",
    "details": [{ "field": "title", "message": "Todo title cannot be empty" }]
  }
}
```

### Operational endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api` | API name and version. |
| `GET` | `/api/health` | Health check; returns 503 if MongoDB is unavailable. |

## Database

MongoDB database: `todoapp` (development default). Collections: `users`, `todos`.

The 2.x schema stores todos as:

```text
{ userId, title, completed, createdAt, updatedAt }
```

### Migrating data from 1.x

Version 1.x stored todos as `{ userId, payload: { todo, checked } }` and its
users predate Mongoose timestamps. Run the idempotent migration once before
starting the 2.x API against an existing database:

```bash
cd todo-backend
npm run migrate          # from TypeScript sources
# or, in a compiled deployment:
npm run migrate:prod
```

The migration converts legacy todo documents and backfills missing `createdAt` /
`updatedAt` fields on users from their ObjectId. Credentials and bcrypt hashes
are untouched. Login also tolerates users that have not been backfilled yet, so
the site remains usable during a rolling deploy.

Run the migration with the same environment variables as the API; configuration
is validated at startup, so `TODO_MONGO_URI` and `JWT_SECRET` must both be set.

## Testing

```bash
# Backend — 36 API integration and migration tests using an in-memory MongoDB
cd todo-backend
npm test

# Frontend — 26 component and API-client tests
cd todo-frontend
npm test
```

Other useful commands:

```bash
cd todo-backend && npm run build
cd todo-frontend && npm run build
```

## Security notes

- Passwords are hashed with bcrypt (cost 12 by default).
- Login responses are identical for unknown users and wrong passwords, and a
  bcrypt comparison always runs to reduce username-enumeration timing leaks.
- JWTs are signed and verified with HS256, an issuer, and an audience.
- Every todo query includes the authenticated user id, preventing cross-account
  access (including update/delete by guessed id).
- Request bodies and params are validated with Zod; unknown fields are rejected.
- Auth endpoints are rate limited, Helmet sets security headers, and JSON body
  size is capped.
- The frontend never logs tokens and removes the stored token on a 401.

## Deployment

- Images: `registry.keyboardcrash.com/todo-backend:latest` and
  `registry.keyboardcrash.com/todo-frontend:latest`
- Domain: `todoapp.keyboardcrash.com`
- Backend: Node.js on port 80, built from TypeScript.
- Frontend: static Vite build served by nginx, which also proxies `/api` to the
  backend container.

The GitHub Actions workflow runs both test suites and builds before pushing
images on `main`/`master`.
