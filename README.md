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

Open <http://localhost:3000>. Vite proxies `/api` requests to `http://localhost:8000`. The backend creates its default local `backend/data/ruko.db` SQLite database automatically. For configuration overrides, set environment variables in the shell or copy `.env.example` to `.env` for Compose; the local Python process does not automatically load the root `.env` file. Defaults work without any environment file.

## What works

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
- `backend/tests/` contains isolated API and risk-engine tests. The test suite uses a temporary in-memory SQLite database and runs the FastAPI lifespan setup.
- `docker-compose.yml` runs both services and persists the database independently from containers.

## API quick reference

- `GET /api/health` — service and database readiness.
- `GET /api/v1/health` — versioned service and database readiness.
- `POST /api/v1/checks` — evaluate and save `{"message":"..."}` (5–5000 characters).
- `GET /api/v1/checks?limit=5` — return recent checks (limit 1–50).
- Interactive docs: `http://localhost:8000/docs`.

## Tests and configuration validation

From the repository root:

```bash
(cd backend && python -m pip install -r requirements.txt && python -m pytest -q)
(cd frontend && npm install && npm run build)
docker compose config
```

To exercise the full Docker stack, run `docker compose up --build` and check both the web page and the API health endpoint listed above. A successful `docker compose config` only validates the Compose file; it does not build images or start containers.

## Troubleshooting

- **Port 3000 or 8000 is already in use:** stop the process using that port, then run Compose again.
- **The frontend says it cannot connect:** confirm the backend health endpoint responds at `http://localhost:8000/api/health`. For local development, start the backend first; Vite forwards `/api` requests to port 8000.
- **Compose frontend stays unhealthy or does not start:** use `docker compose ps` and `docker compose logs backend frontend`. The frontend waits until the backend health check succeeds.
- **Saved checks disappeared:** Compose stores them in the `ruko-data` named volume. `docker compose down -v` deletes that volume and its data.
- **Voice input is unavailable:** browser support for Web Speech Recognition varies. Type or paste the message instead; server-side analysis works without microphone access.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/ruko.db` (Compose uses `/app/data/ruko.db`) | SQLAlchemy database URL |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed browser origins |
| `LOG_LEVEL` | `INFO` | Backend log level |
| `VITE_API_BASE_URL` | `/api/v1` | Frontend API prefix (same-origin by default) |

Do not put secrets in frontend `VITE_*` variables: Vite embeds them into public browser assets. RUKO's initial version requires no secrets.
