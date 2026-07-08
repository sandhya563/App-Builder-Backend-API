# App Builder — Backend

AI-powered HighLevel App Builder backend built with Node.js, NestJS, and Firebase. Developed scalable REST APIs, AI-driven app generation, secure authentication, Firestore integration, Cloud Storage, FCM push notifications, and real-time data synchronization.

## Tech Stack

- **NestJS** — Node.js framework
- **Firebase Admin SDK** — Auth verification, Firestore database
- **Anthropic Claude** — LLM for code generation
- **Swagger/Scalar** — API documentation

## Project Structure

```
src/
├── main.ts                    # Application entry point
├── app.module.ts              # Root module
├── common/
│   ├── configs/               # App configs (HighLevel, etc.)
│   ├── decorators/            # Custom decorators (@CurrentUser)
│   ├── filters/               # Exception filters
│   ├── guards/                # Auth guards (Firebase)
│   ├── helpers/               # Utility functions
│   └── interceptors/          # Request interceptors
├── core/
│   ├── core.module.ts         # Core module (global)
│   ├── database/              # Firebase service
│   └── seeders/               # Data seeders
└── modules/
    ├── auth/                  # Authentication & HighLevel OAuth
    ├── projects/              # Project CRUD
    ├── chat/                  # Chat & AI generation (SSE)
    ├── files/                 # File management
    └── snapshots/             # Version control (snapshots)
```

## Setup

1. Copy `.env.example` to `.env` and fill in your values
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run in development mode:
   ```bash
   npm run start:dev
   ```

## API Documentation

Once running, visit:
- **Scalar docs:** http://localhost:3002/api/docs
- **Swagger UI:** http://localhost:3002/api/docs/swagger

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Start in watch mode |
| `npm run build` | Build for production |
| `npm run start:prod` | Run production build |
| `npm run test` | Run unit tests |
| `npm run test:e2e` | Run e2e tests |

## API Endpoints

### Auth
- `GET /api/auth/highlevel/connect` — Get HighLevel OAuth URL
- `GET /api/auth/highlevel/callback` — OAuth callback (redirects to frontend)
- `GET /api/auth/highlevel/status` — Check connection status

### Projects
- `POST /api/projects` — Create project
- `GET /api/projects` — List projects
- `GET /api/projects/:id` — Get project
- `PATCH /api/projects/:id` — Update project
- `DELETE /api/projects/:id` — Soft-delete project

### Chat & Generation
- `GET /api/projects/:id/chat/history` — Get chat history
- `POST /api/projects/:id/chat/generate` — Generate code (SSE stream)

### Files
- `GET /api/projects/:id/files` — Get file tree
- `GET /api/projects/:id/files/content?path=...` — Get file content
- `POST /api/projects/:id/files` — Save file
- `DELETE /api/projects/:id/files?path=...` — Delete file

### Snapshots
- `GET /api/projects/:id/snapshots` — List snapshots
- `POST /api/projects/:id/snapshots` — Create snapshot
- `POST /api/projects/:id/snapshots/:snapshotId/restore` — Restore snapshot

## Environment Variables

See `.env.example` for all required variables.

