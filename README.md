# Time Bridge

React (Vite) frontend with a Node.js + Express backend. Data is saved in `backend/data/capsules.json`.

## Run (two terminals)

Terminal 1:

    cd backend
    npm install
    npm run dev

Terminal 2, from the project root:

    npm install
    npm run dev

Open http://localhost:5173. The backend runs on http://localhost:5000.
If Vite picks another port, change the CORS origin in `backend/server.js`.

## API
GET, POST `/api/capsules` and GET, PATCH, DELETE `/api/capsules/:id`

For local use only: there is no login yet.
