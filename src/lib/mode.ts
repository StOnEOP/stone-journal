/**
 * Where the journal keeps its data, fixed at build time.
 *
 * - synced (default): the /api routes and your Supabase database, behind a password.
 * - local: this browser only (IndexedDB). No server, no account. Built with
 *   `vite --mode browser` (npm start, npm run build:local), or any build with
 *   PQ_PUBLIC_LOCAL=true (how the local Deploy button sets it on Vercel).
 */
export const LOCAL_MODE = import.meta.env.MODE === 'browser' || import.meta.env.PQ_PUBLIC_LOCAL === 'true';
