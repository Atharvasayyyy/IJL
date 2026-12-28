// Vercel function: every request is sent here (see vercel.json) and handled by the backend.
// dist/fn/handler.mjs is built from src/vercel.ts by `npm run build`.
export { default } from "../dist/fn/handler.mjs";
