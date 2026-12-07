# Belupacito

Belupacito is an AI pet-care companion for dog and cat owners. It gives practical, cautious symptom assessments, asks relevant follow-up questions, explains what to observe, and makes clear when veterinary care may be needed. It is educational guidance, not a diagnosis or substitute for a licensed veterinarian.

## Technology

- HTML, CSS, and browser JavaScript
- Python 3, FastAPI, and Uvicorn
- SQLAlchemy with SQLite
- JWT authentication and bcrypt password hashing
- Environment-based configuration with `.env`
- OpenAI-compatible chat-completions API through an isolated AI service

## Setup

From the project root in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set a strong `SECRET_KEY` and the server-side AI credentials in `.env`:

```env
AI_API_KEY=your_api_key_here
AI_API_URL=https://generativelanguage.googleapis.com/v1beta/openai/
AI_MODEL=gemini-3.6-flash
SECRET_KEY=replace_with_a_long_random_secret
DATABASE_URL=sqlite:///./belupacito.db
AI_TOTAL_TIMEOUT_SECONDS=75
```

The AI key stays on the server and is never sent to the browser or stored in the JWT. `.env`, the virtual environment, and the SQLite database are ignored by Git.

## Local development

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

For backend Python auto-reload during development, add `--reload --reload-dir backend`. Frontend HTML, CSS, and JavaScript changes are served from disk and only need a browser refresh. The included `start-server.bat` runs without the Windows reload worker for more reliable local use. To opt into backend reload from that launcher, set `$env:UVICORN_RELOAD = "1"` in PowerShell before starting it.

In Windows CMD, open the project folder and start the server with:

```cmd
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`. Do not open the HTML with `file://`; FastAPI serves the page routes, static assets, and API from the same origin. The frontend uses relative `/api/...` requests, so no frontend API URL needs to be set for local development or a same-origin deployment.

To smoke-test the server in PowerShell:

```powershell
$baseUrl = "http://127.0.0.1:8000"
Invoke-RestMethod "$baseUrl/api/health"
foreach ($path in @("/login", "/welcome", "/chat", "/register")) {
    (Invoke-WebRequest -UseBasicParsing "$baseUrl$path").StatusCode
}
```

For a separate server window, double-click `start-server.bat` from the project folder. It waits for `/api/health` before opening the welcome page, and reports if the server does not start. It uses `PORT` if set, otherwise port `8000`.

For automatic startup whenever you sign in to Windows, run this once in PowerShell from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\install-server-autostart.ps1
```

This adds a shortcut to your Windows Startup folder. It starts the local server at `http://127.0.0.1:8000` after future Windows sign-ins.

## Page routes

- `GET /login` — Login page
- `GET /welcome` — Welcome page
- `GET /` — redirects to `/welcome`
- `GET /chat` — Chat page
- `GET /register` — Account registration page

Successful login stores the token for the browser session and opens `/welcome`; “Start chatting” opens `/chat`. Missing or expired sessions return to `/login`. Logging out clears the browser session and returns to `/login`. The New Conversation button creates a saved conversation without deleting previous chats.

## API endpoints

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `POST /api/chat`
- `POST /api/conversations`
- `GET /api/conversations`
- `GET /api/conversations/{conversation_id}` — returns the latest 50 messages; use `?before=<message_id>` to load older messages.
- `DELETE /api/conversations/{conversation_id}`

Protected routes require `Authorization: Bearer <token>`. Conversation queries always include the authenticated user ID, preventing one user from reading another user's data.

## Railway preparation

The app is a single FastAPI service that serves both the frontend and backend. `Procfile` starts Uvicorn on `0.0.0.0` and Railway's supplied `PORT`; no Railway domain or deployment is assumed. Configure `AI_API_KEY` and a strong `SECRET_KEY` as Railway service variables. Configure persistent database storage if account and conversation data must survive service restarts; the default SQLite file is local storage. Do not add API keys to frontend files.

No CORS configuration is needed while the frontend and API share the same origin. If they are later split into separate services, set `window.BELUPACITO_API_BASE_URL` before `api-config.js` loads and add only the deployed frontend origin to the backend CORS allowlist.

## Safety behavior

The system prompt directs Belupacito to use possible-cause language rather than unsupported diagnoses, explain medical terms plainly, ask for missing context, avoid unsafe human-medication advice, and prioritize emergency veterinary care for trouble breathing, collapse, seizures, severe bleeding, poisoning, inability to urinate, severe weakness, pale/blue gums, heatstroke, and similar warning signs.

## Troubleshooting

- **Missing API key:** The server logs the configuration failure and chat returns a safe connection message. Add `AI_API_KEY` to `.env` and restart Uvicorn.
- **Invalid AI credentials or provider outage:** Check `AI_API_URL`, `AI_MODEL`, account limits, and provider status. Technical details remain in server logs.
- **401 after being idle:** Log in again; the JWT expires according to `ACCESS_TOKEN_EXPIRE_MINUTES`.
- **Port already in use:** Run `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8001` and open `http://127.0.0.1:8001`.
- **Database reset during local development:** Stop the server, remove `belupacito.db`, and start it again. This deletes local accounts and conversations.
