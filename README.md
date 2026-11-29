# RUKO — Before you believe. Before you pay.

A voice-first scam-awareness assistant for people in India. RUKO helps people pause and inspect suspicious calls, messages, and payment requests before acting.

> **Prototype notice:** RUKO uses local rule-based text matching, not an AI model. It can miss scams or flag legitimate messages; it is not a guarantee, emergency service, or financial advice. Never share an OTP, UPI PIN, password, or remote screen access. If money has been lost in India, contact your bank and call cybercrime helpline **1930** or report at [cybercrime.gov.in](https://cybercrime.gov.in/).

## Run with Docker Compose

Requirements: Docker Desktop / Docker Engine with the Compose plugin.

```bash
docker compose up --build
```

Open <http://localhost:3000> for RUKO, <http://localhost:8000/docs> for FastAPI docs, and <http://localhost:8000/api/health> for the backend health check. No `.env` file, API key, or paid service is required. Compose persists SQLite data in the `ruko-data` named volume. `docker compose down -v` also deletes saved checks.

## Run locally

Requirements: Node.js 20+ and Python 3.11+.

In one terminal:

```bash
cd backend
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. Vite proxies `/api` requests to `http://localhost:8000`. The backend creates its local SQLite database automatically. The local Python process does not load the root `.env` file automatically; defaults work without it.

## Multilingual voice input and spoken guidance

Choose **English (India)** (`en-IN`), **Hindi** (`hi-IN`), **Telugu** (`te-IN`), or **Tamil** (`ta-IN`) before tapping **Speak it**. The browser's Web Speech Recognition implementation receives the selected locale. Actual availability and recognition quality depend on the browser, device, operating system, and its installed/service-supported languages; RUKO cannot guarantee recognition for any locale. If unavailable, permission is denied, or the language is unsupported, the interface explains what happened and you can type or paste the message instead. The transcript remains editable before submission.

The microphone is activated only after an explicit button press, for one speech-recognition session. RUKO does not record or store audio and does not listen to calls or in the background. Browser speech services may have their own processing and privacy practices; consult the browser provider's documentation. After a check, **Read aloud** asks the browser's built-in speech synthesis to speak the safety recommendations in the selected locale when the device has a suitable voice. Read-aloud support also varies by device; recommendations remain available as text.

## Features and architecture

- Responsive React + Vite + Tailwind interface, editable text input, voice input, risk results, recent checks, and copyable advice.
- Local rule-based scam indicators and clear actions, without external APIs or keys.
- FastAPI endpoints: `GET /api/health`, `GET /api/v1/health`, `POST /api/v1/checks`, and `GET /api/v1/checks?limit=5`.
- SQLAlchemy and SQLite storage; same-origin API proxy in Vite development and Nginx in Compose.
- Docker Compose starts frontend on port 3000 and backend on port 8000.

## Tests

```bash
(cd backend && python -m pip install -r requirements.txt && python -m pytest -q)
(cd frontend && npm install && npm test && npm run build)
docker compose config
```

`docker compose config` checks Compose syntax but does not build or start containers. To exercise the complete stack, run `docker compose up --build` and check the URLs above.
