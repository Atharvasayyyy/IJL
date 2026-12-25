# IJL

IJPL Order Tracking CRM.

| Folder | What | Run |
|---|---|---|
| [backend/](backend/README.md) | Node + SQLite server, organised feature by feature | `cd backend && npm install && npm run dev` (port 4178) |
| [client/](client/README.md) | React frontend | `cd client && npm install && npm run dev` (http://localhost:5173) |

Start the backend first, then the client. `VITE_DATA=mock npm run dev` in `client/` runs the
frontend alone with sample data (this is what the Vercel deploy uses).
