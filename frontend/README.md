# C0NNECT Frontend

The C0NNECT frontend is a responsive React and TypeScript application that provides the user-facing interface for real-time messaging and audio/video communication. It communicates with the FastAPI backend through HTTP and WebSockets, and uses browser media APIs and WebRTC for voice notes and calls.

The client is structured around reusable components, custom hooks, focused API clients and services. Presentation is separated from state management, networking and media operations so that individual features can be maintained without unnecessarily changing unrelated components.

## Features

- Authentication screens and session management using browser session storage.
- User search, connection requests, online presence and last-seen indicators.
- Direct and group messaging with history, delivery/read indicators and unread badges.
- Group creation and member management restricted to accepted connections of the acting user, with backend enforcement.
- Profile pictures and group pictures, including the other participant's picture on call screens.
- File attachments, voice-note recording and custom audio playback with seeking and elapsed time.
- Searchable emoji picker with categories, skin tones, recent emojis and cursor-aware insertion.
- Audio and video call overlays, persistent call-history cards and missed-call notifications.
- Responsive dark-themed layouts for desktop and mobile browsers.

## Technology stack

| Technology | Purpose |
| --- | --- |
| React | Component composition and rendering |
| TypeScript | Typed props, state, API contracts and events |
| Vite | Development server, bundling and reverse proxy |
| CSS | Responsive layouts, themes and feature-specific styling |
| Lucide React | Interface icons |
| emoji-picker-react | Emoji selection and search |
| Fetch API | HTTP requests and authenticated media retrieval |
| WebSocket | Real-time messages, receipts, presence and signalling |
| WebRTC | Live peer-to-peer audio/video (or TURN-relayed media) |
| MediaRecorder / HTML audio | Recording and playing voice notes |
| mkcert | Locally trusted development HTTPS certificates |

## Project structure

```text
frontend/
├── src/
│   ├── api/
│   │   ├── auth.ts
│   │   ├── connections.ts
│   │   ├── groups.ts
│   │   ├── http.ts                   # Shared HTTP client and API errors
│   │   ├── index.ts                  # API facade
│   │   ├── media.ts
│   │   ├── messages.ts
│   │   └── users.ts
│   ├── assets/
│   │   ├── hero.png
│   │   ├── react.svg
│   │   └── vite.svg
│   ├── components/
│   │   ├── AccountSettingsModal.tsx
│   │   ├── AuthScreen.tsx
│   │   ├── CallHistoryCard.tsx
│   │   ├── CallOverlay.tsx
│   │   ├── ChatApp.tsx                # Main chat composition
│   │   ├── ChatSidebar.tsx
│   │   ├── ConversationHeader.tsx
│   │   ├── CreateGroupModal.tsx
│   │   ├── EmojiPickerPanel.tsx
│   │   ├── EmptyChat.tsx
│   │   ├── GroupPicture.tsx           # Shared avatar rendering
│   │   ├── ManageGroupMembersModal.tsx
│   │   ├── MessageComposer.tsx
│   │   ├── MessageList.tsx
│   │   ├── MessageTicks.tsx
│   │   └── VoiceNotePlayer.tsx
│   ├── css/
│   │   ├── index.css                  # Shared stylesheet entry point
│   │   ├── base.css
│   │   ├── auth.css
│   │   ├── chat.css
│   │   ├── overlays.css
│   │   ├── responsive.css
│   │   ├── call-history.css
│   │   ├── emoji-picker.css
│   │   └── welcome.legacy.css         # Retained legacy stylesheet, not imported
│   ├── hooks/
│   │   ├── useAccountSettings.ts
│   │   ├── useAudioPlayback.ts
│   │   ├── useAuthForm.ts
│   │   ├── useComposer.ts
│   │   ├── useContacts.ts
│   │   ├── useConversation.ts
│   │   ├── useCreateGroup.ts
│   │   ├── useGroupSettings.ts
│   │   ├── useMediaSource.ts
│   │   ├── useSession.ts
│   │   ├── useSocket.ts
│   │   ├── useVoiceRecorder.ts
│   │   └── useWebRTC.ts
│   ├── realtime/
│   │   ├── chatEvents.ts              # Incoming event dispatch
│   │   ├── iceServers.ts              # STUN / TURN settings
│   │   └── socket.ts                  # Dynamic WebSocket URL
│   ├── services/
│   │   ├── mediaService.ts
│   │   └── messageService.ts
│   ├── utils/
│   │   ├── chat.ts
│   │   ├── datetime.ts
│   │   └── errors.ts
│   ├── App.tsx
│   ├── config.ts
│   ├── main.tsx
│   ├── types.ts
│   └── vite-env.d.ts
├── tests/
│   └── chat.test.mjs
├── certs/                            # Generated locally; not committed
│   ├── cert.pem
│   └── key.pem
├── .env                              # Local development settings
├── index.html
├── package.json
├── vite.config.ts
└── README.md
```

All application styles are inside `src/css/`. Shared styles are loaded from `index.css`; feature-specific styles may be imported by the corresponding component. The certificate directory is generated during local setup. Standard Vite project tooling files are not exhaustively listed.

## Architecture and design patterns

```mermaid
flowchart TD
    A[App / ChatApp] --> C[UI components]
    C --> H[Custom hooks]
    H --> S[Services]
    H --> R[Realtime event handlers]
    H --> API[Feature API clients]
    S --> API
    API --> HTTP[Shared HTTP client]
    HTTP --> B[FastAPI backend]
    R <-->|WebSocket| B
    H <-->|Browser media APIs| M[WebRTC / MediaRecorder / Audio]
```

| Layer | Responsibility |
| --- | --- |
| Components | Present state and expose user interactions. `ChatApp` composes the chat features. |
| Hooks | Manage React state, effects and resource lifecycles: sessions, contacts, conversations, drafts, sockets, recording, playback and calls. |
| Services | Coordinate operations such as attachment upload followed by message submission. |
| API clients | Translate feature operations into HTTP requests through a shared request helper. |
| Realtime | Construct socket URLs, dispatch events and configure WebRTC ICE servers. |
| Utilities | Handle pure logic such as conversation identities, message merging, receipt ordering and time formatting. |
| Styles | Control presentation, responsiveness and feature appearance. |

The API facade (`api/index.ts`) provides a unified interface when needed. New features can use specific API modules instead of depending on the entire facade. Callback injection keeps features such as recording independent of what happens to their results. WebSocket event dispatch follows an Observer-style approach; feature hooks manage their own lifecycles and state transitions.

The custom audio player separates authenticated media retrieval (`useMediaSource`) from playback (`useAudioPlayback`) and rendering (`VoiceNotePlayer`). The emoji panel wraps the third-party library, so its implementation is isolated from the message composer. This architecture applies SOLID principles in a React-friendly way rather than forcing class-based patterns onto functional components.

## Installation

Use a Node.js release supported by the installed Vite version. From `frontend/`:

```bash
npm install
```

If the emoji picker dependency is not already listed in `package.json`, install it once and commit the updated package manifest and lockfile:

```bash
npm install emoji-picker-react
```

Start the backend separately using the [backend README](../backend/README.md#running-the-server).

## Configuration

Create `frontend/.env`:

```dotenv
BACKEND_URL=http://127.0.0.1:8000
VITE_API_URL=
DEV_ALLOWED_HOSTS=
VITE_STUN_URL=stun:stun.l.google.com:19302

# Optional TURN relay (use temporary credentials in production):
# VITE_TURN_URL=
# VITE_TURN_USERNAME=
# VITE_TURN_CREDENTIAL=
```

| Variable | Description |
| --- | --- |
| `BACKEND_URL` | Server-side Vite proxy target, reachable from the environment running Vite. |
| `VITE_API_URL` | Optional absolute backend origin, without `/api`. Leave empty for same-origin proxy requests. |
| `DEV_ALLOWED_HOSTS` | Optional comma-separated trusted development hostnames, without schemes or paths. |
| `VITE_STUN_URL` | STUN server used for WebRTC ICE negotiation. |
| `VITE_TURN_URL` | Optional TURN server for calls that cannot establish a direct connection. |
| `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL` | Optional TURN authentication settings. |

Variables prefixed with `VITE_` are exposed to browser code. Do not put backend secrets or permanent private credentials in them. The loopback proxy target assumes both development servers run in the same WSL environment.

## HTTPS development with WSL and mkcert

### Why HTTPS is required

Microphone and camera access require a browser secure context. A normal HTTP WSL IP address is not considered secure, so `navigator.mediaDevices.getUserMedia()` may be unavailable. Trusted HTTPS allows C0NNECT to use recording and calling features without disabling browser security.

Only Vite needs a development TLS certificate. The browser communicates with Vite over HTTPS/WSS; Vite proxies HTTP and WebSocket requests internally to FastAPI. There is no need to generate a separate certificate for the backend.

### 1. Install mkcert on Windows

Run in **Windows PowerShell**, because the Windows browser must trust the certificate authority:

```powershell
winget install --id FiloSottile.mkcert --exact
```

Reopen PowerShell if necessary, then initialise the local certificate authority:

```powershell
mkcert -install
```

Accept the trust-store installation prompt. If using a browser with a separate trust store, ensure that it also trusts the local CA. See the [mkcert project](https://github.com/FiloSottile/mkcert) for alternative installation methods.

### 2. Generate a certificate for the WSL IP

In WSL, confirm the IP address used to access the frontend:

```bash
hostname -I
```

In Windows PowerShell, navigate to the project's `frontend/` directory on the shared Windows filesystem. For example, from the repository root:

```powershell
cd frontend
New-Item -ItemType Directory -Force -Path certs | Out-Null
$WSL_IP = ((wsl hostname -I).Trim() -split '\s+')[0]
Write-Output $WSL_IP
```

If multiple addresses or WSL distributions are present, select the actual IP of the distribution running Vite (the first address is not guaranteed to be the correct one). Generate the certificate:

```powershell
mkcert -key-file certs/key.pem -cert-file certs/cert.pem $WSL_IP localhost 127.0.0.1
```

This creates the private key and a certificate covering the selected IP address, `localhost` and `127.0.0.1`. When the project is on the Windows filesystem, WSL can read the same files through `/mnt/c/...`. If the project lives in the WSL filesystem, use the appropriate shared path or securely copy the generated leaf certificate and its private key to `frontend/certs/`.

### 3. Configure Vite

Merge the following example into `vite.config.ts`, retaining any existing plugins, React Compiler options and build settings. The HTTPS files are loaded for the development server rather than for a normal production build.

```typescript
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.BACKEND_URL || 'http://127.0.0.1:8000'

  const allowedHosts = (env.DEV_ALLOWED_HOSTS || '')
    .split(',')
    .map(host => host.trim())
    .filter(Boolean)

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts,
      https: command === 'serve' ? {
        key: readFileSync(new URL('./certs/key.pem', import.meta.url)),
        cert: readFileSync(new URL('./certs/cert.pem', import.meta.url)),
      } : undefined,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
        },
        '/ws': {
          target,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  }
})
```

This example assumes HTTPS is wanted whenever the development server is started. Generate the certificates before starting it. Keep `VITE_API_URL` empty when using this proxy. HTTP request paths remain relative, and `src/realtime/socket.ts` automatically selects `wss:` for HTTPS pages and `ws:` for HTTP pages. No WSL IP address is hardcoded in the React source or backend settings.

### 4. Start both servers

In WSL, start the backend from `backend/` with its virtual environment activated:

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

In a second WSL terminal, from `frontend/`:

```bash
npm run dev
```

Open the HTTPS network address reported by Vite in the Windows browser:

```text
https://<WSL-IP>:5173
```

Check microphone support in the browser developer console:

```javascript
console.table({
  secureContext: window.isSecureContext,
  mediaDevices: !!navigator.mediaDevices,
  getUserMedia: !!navigator.mediaDevices?.getUserMedia,
  mediaRecorder: typeof MediaRecorder !== 'undefined',
})
```

A supported browser on a trusted HTTPS page should report `true` for these checks. Grant microphone and camera permissions when prompted.

### 5. When the WSL IP changes

WSL's IP can change after a shutdown or restart. If the new IP is not covered by the certificate, repeat certificate generation with the new address and restart Vite. You do not need to recreate or reinstall the certificate authority each time.

Optionally save the following as `frontend/generate-cert.ps1` for Windows PowerShell:

```powershell
param([string]$WslIp)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not $WslIp) {
    $addresses = wsl hostname -I
    if ($LASTEXITCODE -ne 0 -or -not $addresses) {
        throw 'Unable to retrieve WSL IP address.'
    }
    $WslIp = ($addresses.Trim() -split '\s+')[0]
}
if (-not $WslIp) { throw 'No WSL IP address found.' }

New-Item -ItemType Directory -Force -Path certs | Out-Null
mkcert -key-file certs/key.pem -cert-file certs/cert.pem $WslIp localhost 127.0.0.1
if ($LASTEXITCODE -ne 0) { throw 'Certificate generation failed.' }
Write-Host "Frontend: https://${WslIp}:5173"
```

Run `./generate-cert.ps1` in PowerShell (or supply `-WslIp` explicitly if automatic detection selects the wrong address).

### 6. Certificate security

Add local secrets and generated certificate files to `.gitignore`:

```gitignore
.env
.env.*
!.env.example
certs/
```

Never commit private keys, and never share mkcert's `rootCA-key.pem`. The local CA is trusted only on devices where it has been installed. A phone or another computer also needs network access to the development server and certificate trust; a properly configured HTTPS development tunnel may be simpler for testing across devices. For production, use a public trusted certificate rather than mkcert.

## Real-time communication and media

The WebSocket transport is responsible for connecting, reconnecting and receiving events. The dispatcher routes those events to contacts, conversations or WebRTC signalling. The conversation hook merges HTTP history with socket events while avoiding duplicate messages and stale receipt updates.

The server records completed, declined and missed calls, while the client displays them in conversation history. Offline call buttons remain available: the caller is notified if the other participant is offline, and a missed-call record is retained for that participant's next session.

Voice notes are captured using MediaRecorder and sent as authenticated media attachments. The custom player uses an HTML audio element internally and displays application-styled controls. Some recording formats may not initially expose duration metadata, in which case seeking is unavailable until a usable duration is known. Media object URLs are cleaned up by the relevant hooks.

## Build and testing

```bash
npm run build
node --test tests/chat.test.mjs
```

The included pure TypeScript tests cover conversation identity, message matching, duplicate handling and receipt ordering. Run the project's lint command as well if configured (typically `npm run lint`).

Manually verify login/logout, connection requests, group member restrictions, messages and delivery ticks, emoji insertion, attachment transfers, profile pictures, voice recording and playback, two-browser audio/video calls, offline missed-call history and mobile layouts. These checks complement unit tests; successful signalling alone does not prove that live media flows between browsers.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Registration returns a CORS preflight error | Leave `VITE_API_URL` empty and check that `/api` requests target the Vite origin. Restart Vite after changing `.env`. |
| Proxy cannot reach backend | Confirm FastAPI is running and `BACKEND_URL` is reachable from the Vite environment. |
| localhost does not respond in Windows | Use the trusted HTTPS WSL IP shown by Vite, or repair WSL localhost forwarding. |
| Browser reports an untrusted certificate | Check mkcert CA trust in Windows, the certificate IP and the HTTPS address. Regenerate after an IP change. |
| Microphone or camera unavailable | Check `window.isSecureContext`, browser permissions and device availability. |
| WebSocket reconnects repeatedly | Check the `/ws` proxy, authentication token and WSS connection in browser developer tools. |
| Call connects but no media flows | Check permissions, ICE negotiation, network/firewall restrictions and whether TURN is required. |

## Production considerations

`npm run build` generates the compiled frontend in Vite's configured output directory (normally `dist/`). The Vite development proxy is not included in the production bundle. Serve the built assets through a production HTTPS web server or reverse proxy that forwards `/api` and upgrades `/ws` to the FastAPI service. Retain same-origin routing where possible. Configure suitable TURN infrastructure and test calls across different networks.

The current application uses in-app missed-call notifications, not background OS push notifications. Do not describe the application as providing end-to-end encrypted chat storage or fully coordinated multi-device calls.

[Return to project overview](../README.md) · [Backend documentation](../backend/README.md)
