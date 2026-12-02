// Empty base means same-origin requests through Vite or a production proxy.
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')