import { createAuthClient } from 'better-auth/react';

// In production (Vercel), use same-origin so session cookies are first-party (fixes mobile login)
const authBaseURL = import.meta.env.PROD
    ? window.location.origin
    : (import.meta.env.VITE_API_URL || 'http://localhost:3001');

export const authClient = createAuthClient({
    baseURL: authBaseURL,
});
