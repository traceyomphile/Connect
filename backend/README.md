# C0NNECT Backend

The C0NNECT backend is a FastAPI application that manages accounts, connections, conversations, groups, media and audio/video call signalling. It exposes a REST API for persistent operations and a WebSocket endpoint for real-time events. SQLite stores application records, while uploaded files and voice notes are stored on the local filesystem.

The server is the authority for authentication, group membership, accepted connections and media access. The frontend presents these rules but cannot override them.

## Responsibilities

- Register and authenticate users, validate signed access tokens, and manage profiles and account settings.
- Manage connection requests and accepted connections; expose presence and last-seen information.
- Persist direct/group messages and deliver real-time notifications and direct-message delivery/read receipts.
- Create groups, manage administrator roles and validate that newly added users are accepted connections of the person adding them.
- Store media metadata, enforce upload limits and authorise access to files and voice notes.
- Coordinate WebRTC signalling and call state; persist completed, declined and missed calls, including offline attempts.
- Initialise the SQLite database and apply schema migrations automatically.

## Technology stack

| Technology | Purpose |
| --- | --- |
| Python | Application and business logic |
| FastAPI / Uvicorn | REST API, WebSocket endpoints and ASGI server |
| Pydantic | Request validation |
| SQLite | Persistent relational data |
| python-dotenv | Environment configuration |
| python-multipart | File upload handling |
| unittest / HTTPX | Backend integration and regression tests |

Passwords are hashed with salted PBKDF2-HMAC-SHA256. Access tokens are signed with HMAC-SHA256 and expire after the configured lifetime. The token implementation is custom signed-token authentication, not JWT.

## Project structure

```text
backend/
├── app/
│   ├── main.py                     # Application factory and lifespan
│   ├── config.py                   # Environment settings
│   ├── container.py                # Dependency composition root
│   ├── errors.py                   # Application exceptions
│   ├── models.py                   # Pydantic request models
│   ├── ports.py                    # Protocols / dependency contracts
│   ├── api/
│   │   ├── dependencies.py         # Authentication and service injection
│   │   ├── router.py               # HTTP router aggregation
│   │   └── routes/
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── connections.py
│   │       ├── direct_messages.py
│   │       ├── groups.py
│   │       ├── group_members.py
│   │       ├── media.py
│   │       ├── websocket.py
│   │       └── health.py
│   ├── services/
│   │   ├── auth.py
│   │   ├── users.py
│   │   ├── connections.py
│   │   ├── direct_messages.py
│   │   ├── groups.py
│   │   ├── group_members.py
│   │   ├── media.py
│   │   ├── realtime.py
│   │   ├── calls.py                # Call lifecycle and history
│   │   └── policies.py             # Shared authorisation and serialization
│   ├── repositories/
│   │   ├── users.py
│   │   ├── connections.py
│   │   ├── messages.py
│   │   ├── groups.py
│   │   └── media.py
│   ├── persistence/
│   │   ├── connection.py           # SQLite connection lifecycle
│   │   ├── migrations.py           # Schema initialisation and migrations
│   │   ├── schema.sql              # Base schema
│   │   └── unit_of_work.py         # Transaction coordination
│   ├── infrastructure/
│   │   ├── security.py             # Password hashing and token codec
│   │   ├── storage.py              # Local media storage
│   │   └── websocket_manager.py    # Connections, presence and event delivery
│   ├── utils/
│   │   ├── auth.py
│   │   └── datetime.py
│   └── tests/
│       ├── test_backend.py
│       └── test_calls.py
├── data/                           # Generated at runtime (default location)
│   ├── c0nnect.db
│   └── media/
├── .env                            # Local configuration, not committed
├── requirements.txt
└── README.md
```

Python package marker files (`__init__.py`) are omitted from the tree for readability. Runtime data paths can be changed through environment variables.

## Architecture and design patterns

```mermaid
flowchart TD
    A[API routes / WebSocket handler] --> S[Application services]
    S --> P[Ports / protocols]
    P -. implemented by .-> U[SQLite Unit of Work]
    P -. implemented by .-> I[Security, storage and WebSocket adapters]
    U --> R[Repositories]
    R --> D[(SQLite)]
    I --> F[Filesystem / active sockets]
    C[Composition root: container.py] -. constructs and injects .-> S
    C -. constructs .-> I
```

| Pattern | Application |
| --- | --- |
| Repository | Encapsulates SQL behind user, connection, group, message and media operations. |
| Unit of Work | Shares a connection and transaction across repositories; commits or rolls back database changes together. |
| Service Layer | Coordinates use cases and enforces business rules independently of HTTP handlers. |
| Dependency Injection | FastAPI dependencies and constructor injection supply services and adapters. |
| Strategy / Adapter | Password hashing, token encoding, media storage and event publishing are separated behind contracts. |
| Factory | `create_app()` constructs the FastAPI application and the composition root assembles its services. |
| Observer-style events | WebSocket publishing delivers real-time changes to connected clients. |
| State machine | The call service manages ringing, connecting, active and terminal call transitions. |

The design supports single responsibility, focused interfaces, dependency inversion and extension through replaceable implementations. The repositories contain SQL, the services contain business rules, and API handlers translate requests into service operations. The unit of work covers database changes; filesystem operations and WebSocket delivery are separate side effects, not part of the SQLite transaction.

## Installation

Run commands from `backend/` using WSL/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows PowerShell, the virtual environment can instead be activated with `.\.venv\Scripts\Activate.ps1` after creating it with `python -m venv .venv`.

## Configuration

Create a `.env` file directly inside `backend/`. Generate a long random secret once:

```bash
python -c "import secrets; print(secrets.token_hex(64))"
```

Use the generated value in the following configuration (do not use the example placeholder as an actual secret):

```dotenv
C0NNECT_SECRET_KEY=<paste-generated-secret-here>
C0NNECT_DATABASE_PATH=data/c0nnect.db
C0NNECT_MEDIA_DIRECTORY=data/media
C0NNECT_TOKEN_TTL_SECONDS=86400
C0NNECT_MAX_UPLOAD_BYTES=20971520
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `C0NNECT_SECRET_KEY` | Signs authentication tokens | Required; no insecure fallback |
| `C0NNECT_DATABASE_PATH` | SQLite database path | `data/c0nnect.db` |
| `C0NNECT_MEDIA_DIRECTORY` | Uploaded media storage | `data/media` |
| `C0NNECT_TOKEN_TTL_SECONDS` | Token lifetime in seconds | `86400` (24 hours) |
| `C0NNECT_MAX_UPLOAD_BYTES` | Maximum upload size in bytes | `20971520` (20 MiB) |

`C0NNECT` contains the digit zero. The updated configuration loads `backend/.env` explicitly and resolves relative storage paths against `backend/`. Retain the same secret across restarts; changing it invalidates existing tokens.

## Running the server

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

This loopback binding is appropriate when Vite runs in the same WSL environment. If Vite is in a different environment, use an appropriate reachable bind address and restrict access to trusted clients or the proxy.

Useful local endpoints (from the backend environment):

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health: `http://127.0.0.1:8000/api/health`

## API overview

HTTP endpoints are mounted under `/api`. Protected endpoints expect an `Authorization: Bearer <token>` header.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Authenticate and issue token |
| GET | `/api/auth/me` | Retrieve authenticated account |
| GET | `/api/users` | Discover/search users |
| PATCH | `/api/users/me` | Update account |
| POST | `/api/users/me/password` | Change password |
| DELETE | `/api/users/me` | Delete account |
| GET / POST | `/api/connections/requests` | List incoming / create requests |
| PATCH | `/api/connections/requests/{username}` | Accept or reject request |
| GET | `/api/connections/contacts` | List accepted connections, including those without message history |
| GET | `/api/conversations` | List direct conversations |
| GET | `/api/messages/direct/{username}` | Retrieve direct history |
| POST | `/api/messages/direct` | Send direct message |
| POST | `/api/messages/direct/{username}/seen` | Mark direct messages as seen |
| GET / POST | `/api/groups` | List / create groups |
| PATCH | `/api/groups/{group_id}` | Update group details |
| GET / POST | `/api/groups/{group_id}/messages` | Retrieve / send group messages |
| GET / POST | `/api/groups/{group_id}/members` | List / add members |
| DELETE | `/api/groups/{group_id}/members/me` | Leave group |
| DELETE | `/api/groups/{group_id}/members/{username}` | Remove member |
| PATCH | `/api/groups/{group_id}/members/{username}/admin` | Change administrator role |
| POST | `/api/media` | Upload file |
| GET | `/api/media/{media_id}` | Retrieve authorised media |
| GET | `/api/health` | Health check |
| WebSocket | `/ws?token=<token>` | Authenticated real-time connection |

Use Swagger/OpenAPI for full request and response schemas. Do not log or share real access tokens or WebSocket URLs containing them.

## Database and migrations

SQLite is created automatically by `persistence/connection.py` if the database file does not exist. Application startup executes the base schema and pending migrations, tracked in `schema_migrations`. Foreign keys, WAL mode and a busy timeout are enabled. The database stores users, connections, messages, groups, group membership and media metadata.

Call records are stored as direct-message entries with nullable call-specific columns: call ID, kind, status, initiation timestamp, connected duration and termination reason. Migration `004_call_history` adds these fields and a unique call-ID index to existing databases.

Back up the database and media directory before schema changes. Do not delete the database to apply a migration; append new migrations rather than editing deployed migration history.

## Real-time messaging and calls

The WebSocket manager tracks active connections and sends events to connected users. The client uses these events to update messages, presence, receipts and call status. Messages and final call records are persisted independently of whether the recipient is currently connected.

For a call attempt, the call service checks authorisation and server-side presence. Offline recipients produce a missed-call record immediately; online recipients receive WebRTC signalling. Unanswered calls time out after 45 seconds by default (including negotiation). Duration is measured after both participants report a connected peer connection, not while ringing. Terminal records are published to both online participants, and missed calls remain available when an offline recipient returns.

The live media is handled by the browsers using WebRTC, not relayed through the FastAPI WebSocket endpoint.

## HTTPS and the frontend proxy

The recommended development setup terminates HTTPS at Vite, forwarding `/api` and `/ws` internally to FastAPI. Keep the backend proxy target as `http://127.0.0.1:8000` when both servers run in WSL. The frontend and browser use HTTPS/WSS; no separate backend certificate or CORS origin list is needed when all browser requests are same-origin through the proxy.

For direct cross-origin deployments, configure an explicit CORS policy and appropriate WebSocket origin validation. See [Frontend HTTPS setup](../frontend/README.md#https-development-with-wsl-and-mkcert) for certificate generation and Vite configuration.

## Testing

From `backend/`, with dependencies installed and configuration available:

```bash
python -m unittest app.tests.test_backend -v
python -m unittest app.tests.test_calls -v
```

The integration tests use isolated temporary SQLite databases and media directories. They exercise authentication, messaging, group permissions, transaction rollback and call signalling/history. If using the earlier group regression tests, update their fixtures to establish accepted connections before adding users to groups. Browser-to-browser microphone and camera connectivity requires separate manual testing.

## Security and operational limitations

- Keep `.env`, database files (including WAL/SHM companions) and uploaded media private; use a single worker while presence and active calls are stored in process memory.
- Signed tokens are not automatically revoked on logout. Production deployments need a token revocation/rotation strategy, rate limiting and stronger upload validation.
- Offline call notifications are persisted in-app notifications, not operating-system push notifications.
- An abrupt server crash can lose unfinished call state. Distributed presence, cross-device call coordination and reliable event delivery are future improvements.
- The database does not implement end-to-end encryption for messages. HTTPS is transport security, not an end-to-end chat encryption protocol.

[Return to project overview](../README.md) · [Frontend documentation](../frontend/README.md)
