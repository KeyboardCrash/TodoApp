# TodoApp

## Project Overview

Full-stack, account-based todo application. Each authenticated user has a private
list of todos stored in MongoDB. The frontend and backend are separate services
behind nginx in production.

## Tech Stack

- **Backend**: Node.js 24, Express 5, TypeScript 7, Zod 4
- **Frontend**: React 19, React Router 7, React-Bootstrap 2, Bootstrap 5, Vite 8
- **Database**: MongoDB with Mongoose 9
- **Auth**: JWT (HS256) + bcrypt password hashing
- **Testing**: Vitest, Supertest, Testing Library, mongodb-memory-server

## Project Structure

```text
TodoApp/
├── todo-backend/
│   ├── src/
│   │   ├── index.ts          # Bootstrap, Mongo connection, graceful shutdown
│   │   ├── app.ts            # Express app factory
│   │   ├── config/           # Validated environment config
│   │   ├── controllers/      # HTTP layer
│   │   ├── db/               # Mongo connection helpers
│   │   ├── middleware/       # Auth, validation, rate limit, error handler
│   │   ├── models/           # User and Todo Mongoose models
│   │   ├── routes/           # /auth and /todos routers
│   │   ├── scripts/          # Database migrations
│   │   ├── services/         # Business logic
│   │   ├── types/            # Shared types + Express request augmentation
│   │   ├── utils/            # AppError
│   │   └── validation/       # Zod schemas
│   ├── tests/                # API integration tests
│   └── vitest.config.mts
├── todo-frontend/
│   ├── src/
│   │   ├── main.jsx          # React root, providers, Bootstrap/Toastify CSS
│   │   ├── App.jsx           # Route tree
│   │   ├── components/       # NavBar, ProtectedRoute, TodoItem, NewTodoForm
│   │   ├── context/          # AuthProvider / useAuth
│   │   ├── hooks/            # useTodos
│   │   ├── lib/              # API client, token storage, validation, toasts
│   │   ├── pages/            # Home, Login, Register, NotFound
│   │   ├── styles/           # Global CSS
│   │   └── test/             # Test setup, helpers, specs
│   ├── nginx/                # Production static-server config
│   └── vitest.config.js
├── docker-compose.dev.yml
└── .github/workflows/build.yml
```

## Build and Run Commands

### Backend (from `todo-backend/`)

```bash
npm run dev                # tsx watch
npm run build              # TypeScript compile to build/
npm start                  # Run build/index.js
npm run migrate            # Migrate 1.x todo documents
npm run migrate:prod       # Run compiled migration
npm test                   # Vitest (in-memory MongoDB)
npm run test:watch
```

### Frontend (from `todo-frontend/`)

```bash
npm run dev                # Vite dev server, port 3000
npm run build              # Production build to build/
npm run preview            # Preview production build
npm test                   # Vitest + Testing Library
npm run test:watch
```

### Docker

```bash
docker compose -f docker-compose.dev.yml up --build
```

Frontend: <http://localhost:3001> · API: <http://localhost:8081/api>

Docker image targets live in each service’s `Makefile` (`build`, `buildx`,
`buildx-push`).

## API Endpoints

Base path `/api`. Protected routes require `Authorization: Bearer <token>`.

### Public

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/auth/register` | POST | Register (`username`, `password`), returns token + user |
| `/api/auth/login` | POST | Log in, returns token + user |
| `/api` | GET | API name/version |
| `/api/health` | GET | Health check (503 when MongoDB is down) |

### Authenticated

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/auth/me` | GET | Current user |
| `/api/todos` | GET | List current user's todos |
| `/api/todos` | POST | Create todo (`title`) |
| `/api/todos` | DELETE | Delete all of current user's todos |
| `/api/todos/:id` | GET | Get one todo |
| `/api/todos/:id` | PATCH | Update `title` and/or `completed` |
| `/api/todos/:id` | DELETE | Delete one todo |

`x-access-token` is still accepted as a legacy auth header during migration.

**Data scope**: Every todo read/write is filtered by the `userId` from the JWT.
Never query todos by id alone.

**Todo document**:

```text
{ userId, title, completed, createdAt, updatedAt }
```

Error responses use `{ error: { code, message, details? } }`.

## Environment Variables

### Backend

| Variable | Required | Default |
|----------|----------|---------|
| `TODO_MONGO_URI` | yes | — |
| `JWT_SECRET` | yes (32+ chars) | — |
| `PORT` | no | `80` |
| `NODE_ENV` | no | `development` |
| `JWT_EXPIRES_IN` | no | `1h` |
| `BCRYPT_ROUNDS` | no | `12` |
| `CORS_ORIGINS` | no | empty (same-origin only) |
| `TRUST_PROXY` | no | `1` in production, `0` otherwise |

### Frontend

| Variable | Default |
|----------|---------|
| `VITE_API_PROXY` | `http://localhost:8081` (dev proxy only) |

## Testing

- Backend tests live in `todo-backend/tests/` and use `supertest` against the
  real Express app plus an in-memory MongoDB. They cover registration, login,
  token verification, validation, auth isolation, full todo CRUD, and the 1.x
  migration.
- Frontend tests live in `todo-frontend/src/test/` and cover the API client,
  session restoration, auth forms, routing, and todo create/toggle/edit/delete
  flows with a mocked `fetch`.
- Both suites must pass before pushing; CI runs them first.

## Code Style and Conventions

- **Backend**: strict TypeScript. Routes are thin; business logic lives in
  `services/`, HTTP shaping in `controllers/`. Async errors are forwarded to the
  central error handler (Express 5 handles rejected promises).
- **Frontend**: function components and hooks. Network calls go through
  `src/lib/api.js`; never call `fetch` directly from components.
- **Auth state**: use `useAuth()`. Todo state and mutations use `useTodos()`.
- **Naming**: camelCase for variables/functions, PascalCase for components,
  `*.service.ts` / `*.controller.ts` / `*.routes.ts` for backend modules.
- **Validation**: define Zod schemas in `todo-backend/src/validation/schemas.ts`
  and mirror client-side checks in `todo-frontend/src/lib/validation.js`.

## Database

- Host: `mongodb` on the Docker network (`localhost:27017` outside Docker)
- Database: `todoapp` (development default)
- Collections: `users`, `todos`
- Indexes: unique `users.username`; `todos` has `userId` and a compound
  `{ userId: 1, createdAt: -1 }` index.

### Upgrading a 1.x database

Version 1.x stored `payload: { todo, checked }` and users without timestamps.
Run `npm run migrate` from `todo-backend` before starting 2.x. The migration is
idempotent: it converts legacy todos and backfills missing user timestamps from
their ObjectId, while leaving credentials and password hashes untouched. Login
also tolerates not-yet-backfilled users during a rolling deploy.

## Deployment

- Images: `registry.keyboardcrash.com/todo-backend:latest`, `todo-frontend:latest`
- Domain: `todoapp.keyboardcrash.com`
- Backend: Node.js server on port 80
- Frontend: React build served by nginx on port 80; nginx proxies `/api` to the
  backend container.
- `JWT_SECRET` must be supplied by the production environment (never commit it).
