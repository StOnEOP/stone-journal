/**
 * Where the journal keeps its data, fixed at build time.
 *
 * - synced (default): the /api routes and your Supabase database, behind a password.
 * - local: this browser only (IndexedDB). No server, no account. Built with
 *   `vite --mode browser` (npm start, npm run build:local).
 */
export const LOCAL_MODE = import.meta.env.MODE === 'browser';
