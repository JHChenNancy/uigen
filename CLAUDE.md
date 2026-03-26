# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run setup        # First-time setup: install deps, generate Prisma client, run migrations
npm run dev          # Start dev server with Turbopack
npm run build        # Production build
npm run lint         # Run ESLint
npm run test         # Run all Vitest tests
npm run db:reset     # Reset the SQLite database (destructive)
```

To run a single test file:
```bash
npx vitest run src/lib/__tests__/file-system.test.ts
```

## Environment

- `ANTHROPIC_API_KEY` — Optional. If absent, the app falls back to a `MockLanguageModel` that returns static predefined components.
- `JWT_SECRET` — Optional. Defaults to `"development-secret-key"` in non-production.
- Database: SQLite at `prisma/dev.db`, schema at `prisma/schema.prisma`.

## Architecture

### Request Flow

1. User types in `ChatInterface` → `ChatContext` calls `/api/chat` via Vercel AI SDK `useChat`
2. `/api/chat/route.ts` streams responses using `streamText()` with two custom tools
3. Tool calls are intercepted client-side in `FileSystemContext.handleToolCall()` and applied to the in-memory `VirtualFileSystem`
4. After streaming completes, the server saves the updated messages and filesystem snapshot (JSON-serialized) to the `Project` database record
5. `PreviewFrame` transpiles the virtual filesystem's JSX via Babel (in-browser) and renders in an iframe

### Key Abstractions

**`VirtualFileSystem` (`src/lib/file-system.ts`)** — Fully in-memory file system. Files never touch disk during a session. Serializes to/from JSON for DB persistence. Exposes both high-level ops (`createFile`, `deleteFile`) and text-editing primitives (`replaceInFile`, `insertInFile`) used by the AI tools.

**AI Tools (`src/lib/tools/`)** — Two tools exposed to Claude:
- `str_replace_editor` — View/edit file contents with line-aware string replacement
- `file_manager` — Create, delete, rename files and directories

**`provider.ts` (`src/lib/provider.ts`)** — Returns either the real Anthropic model or `MockLanguageModel`. The mock simulates tool calls with hardcoded component patterns, enabling the app to work without an API key.

**`jsx-transformer.ts` (`src/lib/transform/jsx-transformer.ts`)** — Uses `@babel/standalone` in the browser to transpile JSX/TSX. Builds an import map for CDN-loaded packages, strips CSS imports, and generates a full HTML document injected into the preview iframe.

### State Management

- **`FileSystemContext`** (`src/lib/contexts/file-system-context.tsx`) — Owns the `VirtualFileSystem` instance, currently selected file, and the `handleToolCall` dispatcher that routes AI tool calls to the right VFS method.
- **`ChatContext`** (`src/lib/contexts/chat-context.tsx`) — Wraps Vercel AI SDK's `useChat`, injects tool result handlers from `FileSystemContext`, and tracks anonymous session work via `anon-work-tracker.ts`.

### Authentication

JWT tokens stored in an httpOnly cookie named `auth-token` (7-day expiry). `src/middleware.ts` protects `/api/projects` and `/api/filesystem` routes. Anonymous users can generate components without signing in; work is tracked via `anon-work-tracker.ts` and can be associated with an account upon sign-up.

### Data Model

Both `messages` (chat history) and `data` (VFS snapshot) are stored as JSON strings on the `Project` model. The `userId` is nullable, supporting anonymous projects.

### UI Layout

`MainContent` uses `react-resizable-panels`: left panel is the chat, right panel toggles between `PreviewFrame` (default) and `CodeEditor` + `FileTree`. The Monaco editor (`CodeEditor`) directly calls `FileSystemContext.updateFile()` on change.

## Path Aliases

`@/*` maps to `src/*` (configured in `tsconfig.json` and resolved in Vitest via `vite-tsconfig-paths`).
#