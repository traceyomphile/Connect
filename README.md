# C0NNECT

**A full-stack, real-time messaging and audio/video communication application.**

C0NNECT allows people to discover other users, establish connections, exchange private and group messages, share files and voice notes, and make browser-based audio and video calls. It combines a React frontend with a FastAPI backend, persistent SQLite storage and real-time WebSocket communication.

The project is designed around separation of concerns, SOLID principles and practical design patterns. It demonstrates how a communication system can integrate authentication, relational data, asynchronous events, media handling and peer-to-peer communication without putting all application logic in a single component or API module.

## DEMO



https://github.com/user-attachments/assets/5e46b9bd-be85-4cfc-aa65-c31261db00a5



## Features

| Area | Functionality |
| --- | --- |
| Accounts | Registration, login, profile pictures, password changes and account settings. |
| Connections | Search by username, send connection requests, accept or decline requests, and view online presence. |
| Messaging | Private and group conversations, persistent message history, delivery/read indicators and live updates. |
| Groups | Create groups, manage membership and administrator roles, and add only accepted connections. |
| Media | File attachments, authenticated downloads, voice-note recording and a custom audio player. |
| Calling | One-to-one audio and video calls using WebRTC, with profile pictures on call screens. |
| Call history | Completed, missed and declined calls recorded in chat history, including initiation time and connected duration. Offline attempts leave persistent in-app missed-call notifications. |
| Interface | Responsive dark-themed chat layout, searchable emoji picker and cursor-aware emoji insertion. |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, CSS, Lucide React, emoji-picker-react |
| Backend | Python, FastAPI, Uvicorn, Pydantic, python-dotenv |
| Persistence | SQLite and local filesystem media storage |
| Real-time communication | WebSockets for application events and WebRTC signalling |
| Audio and video | WebRTC, MediaRecorder, HTML media elements, STUN and optional TURN |
| Local development | WSL, HTTPS development certificates generated with mkcert, Vite reverse proxy |

## System architecture

```mermaid
flowchart LR
    B[Browser: React application] <-->|HTTPS / WSS| V[Vite dev server / proxy]
    V <-->|HTTP / WS| F[FastAPI]
    F --> S[Application services]
    S --> R[Repositories / Unit of Work]
    R --> D[(SQLite)]
    S --> M[Local media storage]
    S --> W[WebSocket manager]
    W --> F
    B <-->|WebRTC media, direct or via TURN| P[Other participant's browser]
```

HTTP endpoints handle authentication, connections, messages, groups and media. WebSockets deliver application events such as new messages, receipts and call signalling. WebRTC transports live audio and video between browsers, directly when possible or through a TURN relay when necessary. FastAPI coordinates the call lifecycle but does not stream the live media itself.

The backend follows a layered architecture with Repository, Unit of Work, Service Layer and dependency injection. The frontend uses component composition, custom hooks, feature-specific API clients and event dispatch to separate presentation from application behaviour.

## Repository layout

```text
C0NNECT/
├── backend/                # FastAPI application, storage and business rules
│   ├── app/
│   ├── requirements.txt
│   └── README.md
├── frontend/               # React client, hooks, API clients and styles
│   ├── src/
│   ├── package.json
│   ├── vite.config.ts
│   └── README.md
└── README.md               # Project overview and setup
```

See [Backend documentation](backend/README.md) for the server architecture, configuration and API, and [Frontend documentation](frontend/README.md) for the client architecture, configuration and HTTPS instructions.

## Getting started

### Prerequisites

- Python 3.13 (the development environment used for this project) and pip.
- A Node.js version compatible with the project's Vite version, and npm.
- A modern browser with WebSocket, WebRTC and MediaRecorder support.
- mkcert for trusted local HTTPS when developing through a WSL IP address.

Run the frontend and backend in separate terminals. The examples assume both servers are running in WSL and the browser runs on Windows; other environments can use the same proxy arrangement with an appropriate backend target.

### 1. Start the backend

From the repository root, in WSL/Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -c "import secrets; print(secrets.token_hex(64))"
```

Create `backend/.env` and set `C0NNECT_SECRET_KEY` to the generated value. See the [backend configuration guide](backend/README.md#configuration) for all supported settings.

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

SQLite and the media directory are initialised automatically at startup. The API documentation is available at `http://127.0.0.1:8000/docs` from the backend environment.

### 2. Start the frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```dotenv
BACKEND_URL=http://127.0.0.1:8000
VITE_API_URL=
DEV_ALLOWED_HOSTS=
```

For WSL IP access, generate the HTTPS certificates first using the [mkcert setup guide](frontend/README.md#https-development-with-wsl-and-mkcert). Then run:

```bash
npm run dev
```

Open the **HTTPS network URL** displayed by Vite. For local HTTP development, use a loopback address such as `http://localhost:5173` only if the Vite configuration permits HTTP and that address is reachable.

### Why HTTPS is important

Browsers require a secure context for microphone and camera access. An ordinary `http://` WSL or LAN IP address is not normally a secure context, even if it is on a private network. C0NNECT uses mkcert to generate a certificate trusted by the Windows development browser, allowing voice notes and calls over `https://<WSL-IP>:5173`.

Vite proxies `/api` and `/ws` to FastAPI, so the browser communicates with a single origin. The backend can remain on internal HTTP and WebSocket connections, and no hardcoded frontend CORS origin list is needed for this configuration. See the [complete HTTPS setup](frontend/README.md#https-development-with-wsl-and-mkcert).

## Try the application

1. Register two test accounts in separate browser sessions (for example, a normal and an incognito window).
2. Search for the other account and accept a connection request.
3. Exchange messages, emojis, attachments and voice notes. Check delivery and read indicators.
4. Create a group using accepted connections and try group messaging and member management.
5. Place an audio or video call while both accounts are online, then hang up and inspect the call record.
6. Log one account out, call it from the other account, then log back in and inspect the missed-call notification and history.

## Development and production considerations

- Keep secrets, local certificates, databases and uploaded media out of version control.
- Use a single backend worker with the current in-memory WebSocket registry and call state. Multiple workers or instances need shared presence and signalling infrastructure.
- Missed-call notifications are in-app, not mobile or operating-system push notifications. Unfinished calls can be lost if the backend crashes.
- HTTPS protects transport to the application; this project does not implement end-to-end encryption for stored chat messages.
- WebRTC calls on different networks may require TURN. A successful signalling exchange alone does not guarantee live audio or video connectivity.
- mkcert certificates are for local development, not public production hosting. A production deployment needs a trusted public TLS certificate, a reverse proxy serving the compiled frontend and forwarding `/api` and `/ws`, and further security and operational hardening.

## Documentation

- [Backend README](backend/README.md)
- [Frontend README](frontend/README.md)
