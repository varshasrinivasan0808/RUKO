# RUKO — Before you believe. Before you pay.

A voice-first scam-awareness assistant for people in India. RUKO gives people a moment to pause and inspect suspicious calls, messages, and payment requests before acting.

> **Prototype notice:** RUKO currently uses transparent, local rule-based text matching, not an AI model. It can miss scams or flag legitimate messages; it is not a guarantee, emergency service, or financial advice. Never share an OTP, UPI PIN, password, or remote screen access. If money has been lost in India, contact your bank immediately and call cybercrime helpline **1930** or report at [cybercrime.gov.in](https://cybercrime.gov.in/).

## Run with Docker Compose (recommended)

Requirements: Docker Desktop / Docker Engine with the Compose plugin.

```bash
docker compose up --build
```

Then open:

- RUKO web app: <http://localhost:3000>
- FastAPI docs: <http://localhost:8000/docs>
- API health check: <http://localhost:8000/api/health>

No `.env` file, API key, or paid service is required. Compose creates a persistent `ruko-data` volume for SQLite. Stop with `Ctrl+C`; run `docker compose down` to stop and remove containers. Use `docker compose down -v` only when you also intend to delete saved checks.

## Run locally without Docker

Requirements: Node.js 20+ and Python 3.11+.

Backend:

```bash
cd backend
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. Vite proxies `/api` requests to `http://localhost:8000`. The backend creates its default local `backend/data/ruko.db` SQLite database automatically. For configuration overrides, copy `.env.example` to `.env` in the repository root before starting Compose; defaults work without it.

## What works in this foundation

- Responsive, accessible React interface with sample scam messages, keyboard-friendly controls, and status/error feedback.
- Browser speech input using the Web Speech API where the browser supports it; transcripts are treated as user input and sent to the local backend.
- Rule-based checks for OTP and UPI PIN requests, urgency, threats, payment demands, remote access, prize lures, sensitive data, and impersonation cues.
- Risk band, matched explanations, actionable safer-next-step guidance, and copyable advice.
- FastAPI `POST /api/v1/checks` and `GET /api/v1/checks` endpoints backed by SQLite.
- `GET /api/health` and `GET /api/v1/health` endpoints that check database connectivity.
- Health-checked Docker Compose services, persistent SQLite volume, and same-origin frontend-to-API proxy.

## Architecture

```text
Browser :3000 (React + Vite / production Nginx)
     | /api/* (Vite proxy in dev; Nginx proxy in Compose)
     v
FastAPI :8000 --> local heuristic risk engine --> SQLAlchemy --> SQLite
                                             (Docker named volume in Compose)
```

- `frontend/` contains the Vite SPA, Tailwind styling, and a production Nginx image.
- `backend/app/` separates API routes, database/session configuration, SQLAlchemy model, request/response schemas, and the rule-based risk engine.
- `backend/tests/` contains API and risk-engine tests.
- `docker-compose.yml` runs both services and persists the database independently from containers.

## API quick reference

- `GET /api/health` — service and database readiness.
- `POST /api/v1/checks` — evaluate and save `{"message":"..."}` (5–5000 characters).
- `GET /api/v1/checks?limit=5` — return recent checks (limit 1–50).
- Interactive docs: `http://localhost:8000/docs`.

## Tests

```bash
cd backend
pip install -r requirements.txt
pytest -q
```

The tests exercise the health check, risk assessment, validation, and saving/listing through FastAPI's test client. Docker Compose can be validated with `docker compose config`; run the full stack with `docker compose up --build`.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/ruko.db` (Compose uses `/app/data/ruko.db`) | SQLAlchemy database URL |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed browser origins |
| `LOG_LEVEL` | `INFO` | Backend log level |
| `VITE_API_BASE_URL` | `/api/v1` | Frontend API prefix (same-origin by default) |

Do not put secrets in frontend `VITE_*` variables: Vite embeds them into public browser assets. RUKO's initial version requires no secrets.
