<div align="center">
</div>

# AgriSmart AI

AgriSmart AI is a React agricultural advisory frontend with an Express API backend.

## Project Structure

- `frontend/` - React, Vite, and Tailwind application
- `backend/` - Express API server and Gemini integration
- `shared/` - Data modules used by both frontend and backend
- `dist/` - Compiled backend server output

View your app in AI Studio: https://ai.studio/apps/2be8d937-ca36-4403-a903-41d960e208f4

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies: `npm install`
2. Configure `GEMINI_API_KEY` in your environment or `.env.local`.
3. Optional vision fallback: configure `OPENROUTER_API_KEY` and set `OPENROUTER_MODEL=google/gemini-omni-1.2-flash` in `.env.local`. Keep provider keys server-side; do not use a `VITE_` prefix.
4. Start the full-stack development server: `npm run dev`
5. Open `http://localhost:3000`.

## Production Build

Run `npm run build` to build the frontend into `frontend/dist` and bundle the backend into `dist/server.cjs`.

Run `npm start` to serve the production build.

## Frontend Deployment

For a frontend-only deployment, use `frontend` as the Netlify base directory and `dist` as the publish directory. API routes still require the backend server or a Netlify Functions migration.

## Render Deployment

Deploy the repository as a Web Service. Render can use the included `render.yaml`, or configure these values manually:

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Environment variable: `GEMINI_API_KEY`
- Optional environment variable: `OPENROUTER_API_KEY` for vision fallback
- Environment variable: `NODE_ENV=production`

The service listens on Render's assigned `PORT` and serves both the frontend and API.
