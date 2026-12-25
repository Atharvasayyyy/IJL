/**
 * Where the app's data comes from.
 *
 *   LIVE (default)        the backend in ../backend (npm run dev there), through the Vite proxy
 *   VITE_DATA=mock        the built-in sample data in src/mocks, no backend needed
 *                         (used for the Vercel preview until the backend is hosted)
 */
export const LIVE = import.meta.env.VITE_DATA !== "mock";
