# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
## Project Structure

frontend/
├── src/
│   ├── api/
│   │   ├── auth.ts
│   │   ├── connections.ts
│   │   ├── groups.ts
│   │   ├── http.ts
│   │   ├── index.ts
│   │   ├── media.ts
│   │   ├── messages.ts
│   │   └── users.ts
│   │
│   ├── assets/
│   │   ├── hero.png
│   │   ├── react.svg
│   │   └── vite.svg
│   │
│   ├── components/
│   │   ├── AccountSettingsModal.tsx
│   │   ├── AuthScreen.tsx
│   │   ├── CallOverlay.tsx
│   │   ├── ChatApp.tsx
│   │   ├── ChatSidebar.tsx
│   │   ├── ConversationHeader.tsx
│   │   ├── CreateGroupModal.tsx
│   │   ├── EmptyChat.tsx
│   │   ├── GroupPicture.tsx
│   │   ├── ManageGroupMembersModal.tsx
│   │   ├── MessageComposer.tsx
│   │   ├── MessageList.tsx
│   │   ├── MessageTicks.tsx
│   │   └── VoiceNotePlayer.tsx
│   │
│   ├── css/
│   │   ├── index.css
│   │   ├── base.css
│   │   ├── auth.css
│   │   ├── chat.css
│   │   ├── overlays.css
│   │   ├── responsive.css
│   │   └── welcome.legacy.css
│   │
│   ├── hooks/
│   │   ├── useAccountSettings.ts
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
│   │
│   ├── realtime/
│   │   ├── chatEvents.ts
│   │   ├── iceServers.ts
│   │   └── socket.ts
│   │
│   ├── services/
│   │   ├── mediaService.ts
│   │   └── messageService.ts
│   │
│   ├── utils/
│   │   ├── chat.ts
│   │   ├── datetime.ts
│   │   └── errors.ts
│   │
│   ├── App.tsx
│   ├── config.ts
│   ├── main.tsx
│   ├── types.ts
│   └── vite-env.d.ts
│
├── tests/
│   └── chat.test.mjs
├── .env.example
├── vite.config.example.ts
└── README.md