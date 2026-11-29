# KanbanSprintBoard

```
kanban/
├── server/
│   ├── package.json  .env.example
│   ├── scripts/seed.js
│   └── src/
│       ├── index.js            # express + http + socket.io bootstrap
│       ├── config/             # env, db connection
│       ├── models/             # User, Board, List, Card, ActivityLog
│       ├── middleware/         # auth (JWT), validate (zod), errorHandler
│       ├── validators/         # zod schemas per route
│       ├── routes/             # auth, boards, lists, cards, activity
│       ├── controllers/
│       ├── services/           # activity.service (append + emit), position.service
│       └── sockets/            # auth handshake, rooms, presence
└── client/
    ├── package.json  .env.example  tailwind.config.js  vite.config.js
    └── src/
        ├── api/                # axios instance + endpoint modules
        ├── store/              # boardStore (optimistic + snapshots), presenceStore, toastStore
        ├── hooks/              # useSocket, useBoardFilters
        ├── components/         # Board, Column, CardItem, CardModal, ActivityDrawer, PresenceStack, FilterBar
        ├── pages/              # Login, Boards, BoardView
        └── lib/                # fractional position helper
```

## How the pieces fit
- **Optimistic rollback:** each mutation in the Zustand store takes a snapshot of the affected slice, applies the change instantly, sends the request with a `clientMutationId`, and restores the snapshot plus a toast if it fails.
- **Socket.IO:** after the REST write succeeds, the server emits to `board:<id>` with the same `clientMutationId`. The originating client ignores echoes it already reconciled; others apply them.
- **Indexes:** `{boardId, listId, position}` serves column rendering and drag reorders, `{boardId, createdAt:-1}` serves cursor-paginated activity, and the text index serves keyword search.

## Setup
Requirements: Node 18+, MongoDB running locally (or an Atlas URI).

```bash
# 1. API
cd server && cp .env.example .env     # set MONGO_URI + JWT_SECRET
npm install
npm run seed                          # demo users, Sprint 24 board, cards, audit log
npm run dev                           # http://localhost:4000

# 2. Web app (new terminal)
cd client && cp .env.example .env
npm install
npm run dev                           # http://localhost:5173
```
Demo logins (password `password123`): `asha@demo.dev`, `rohan@demo.dev`, `meera@demo.dev`.
Open the board in two browsers as different users to see live presence, moves and comments.

## How optimistic rollback, rooms and indexes work together
1. **Drag a card.** `boardStore.moveCard` stores the card's previous `{listId, position}`, applies the new values immediately, then sends `PATCH .../move` with a fresh `clientMutationId`.
2. **Failure** (4xx/5xx/network, e.g. a WIP-limit 409): only that card is restored from the saved slice, a toast shows the server's reason, and a quiet resync runs for 404/409/5xx so state can't drift. Other users' concurrent changes are never overwritten, because the whole board is never snapshotted.
3. **Success:** the server saves, emits `card:moved` to room `board:<id>`, then appends an immutable `ActivityLog` entry and emits `activity:new`.
4. **Echo handling:** the sender's tab already knows the `clientMutationId`, so it ignores its own card/list/comment echoes (it still applies rebalanced positions and activity entries). Everyone else applies the event.
5. **Indexes:** `{boardId, listId, position}` serves column loads, `{boardId, createdAt:-1}` plus the actor/action/entity variants serve the cursor-paginated feed and per-card history, and the `title/description` text index backs server-side keyword search.
6. **Presence:** sockets join the room after a membership check. The server tracks sockets per user and focus per socket, so the avatar stack shows "active" or "away" and handles multiple tabs.

## Collaboration
The board owner clicks **Share**, enters the email of an already-registered user, and that user gets the board in their list. Everyone on the board sees the new member live. Removing a member also disconnects their sockets from the board room.
