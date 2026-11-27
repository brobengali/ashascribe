# AshaScribe — Voice-First Register Logger for Indian ASHA Workers

AshaScribe is a mobile-first, voice-first public-health web application that enables Indian frontline health workers (**ASHA workers**) to log maternal (ANC), newborn (HBNC), and immunization home visits by speaking naturally in **Hinglish**, **Kanglish**, or **Marathi-English**—without typing English forms.

It starts end-to-end with **zero API keys** using a deterministic Python clinical parser and safety-net risk engine, while seamlessly upgrading to the **Gemini Interactions API** (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.5-flash`–`gemini-3.8-flash` with automatic failover) when `GEMINI_API_KEY` is provided.

---

## One-Command Docker Boot (Zero-Key Startup)

No `.env` file or cloud database credentials are required.

```bash
docker-compose up --build
```

- **Frontend UI:** http://localhost:3000
- **Backend API & Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/health (returns `"mode": "rule_engine"` when `GEMINI_API_KEY` is unset)
- **SQLite Persistence:** Stored in Docker volume `ashascribe_data` (`/app/data/ashascribe.db`), pre-seeded on first boot with 3 realistic ASHA visits.

To enable optional Gemini AI mode:
```bash
GEMINI_API_KEY=your_key_here docker-compose up --build
```

---

## Architecture Overview

```text
ASHASCRIBE/
├── docker-compose.yml          # Orchestrates backend (8000) + frontend (3000) + SQLite volume
├── backend/
│   ├── main.py                 # FastAPI endpoints (/health, /extract, /patch-field, /visits, CSV export)
│   ├── database.py             # SQLite initialization, CRUD, and initial RCH/ANMOL seed data
│   ├── models.py               # Pydantic request/response schemas
│   ├── extractor.py            # Dual-mode engine (Gemini 2.5 Flash + deterministic safety-net fallback)
│   ├── clinical_rules.py       # Self-correction resolver, BP/age/date parsers, High-Risk triage rules
│   └── glossary.py             # Indian public-health glossary & regional confirmation templates
└── frontend/
    ├── nginx.conf              # Serves React SPA on :3000 and proxies /api/* -> backend:8000
    └── src/
        ├── App.tsx             # Offline localStorage queue, auto-sync, 3-tab mobile shell
        ├── api.ts              # Typed API client & WhatsApp PHC referral URL builder
        ├── utils/speech.ts     # Web Speech API fallback + speechSynthesis (0.92x read-back)
        └── components/
            ├── TopBar.tsx      # Language selector, Online/Offline toggle, Pending Sync & Engine badges
            ├── RecordTab.tsx   # Wispr Flow dropzone, mic fallback, 3 demos, confirmation card, Speak-a-Fix
            ├── RegisterTab.tsx # Filterable RCH/ANMOL register + one-click CSV export
            └── FollowupsTab.tsx# Overdue/Today, Upcoming 7 Days, Later checklist
```

---

## Wispr Flow Integration Notes

1. **Auto-Focused Dictation Dropzone:** The `Record` tab opens with focus directly inside the dictation textarea so an ASHA worker using **Wispr Flow** (desktop/mobile keyboard voice dictation) can hold the Wispr Flow hotkey and speak immediately without extra clicks.
2. **Burst Injection Detection (900ms Debounce):** When Wispr Flow injects a transcribed block (`>= 10` characters in a single input event), AshaScribe automatically triggers extraction after a `900ms` debounce—no manual form submission needed.
3. **Browser Mic Fallback:** When Wispr Flow is not active, the central **"Tap to Speak"** button uses the browser's `SpeechRecognition` (`en-IN` / `hi-IN` / `kn-IN` / `mr-IN`) API.
4. **Human-in-the-Loop Voice Read-Back & Single-Field Patching:** Extracted English RCH fields are read back in the worker's selected language at `0.92x` speed via `window.speechSynthesis`, and `"Speak a Fix"` updates only the corrected field (`POST /api/patch-field`) while re-running deterministic high-risk triage rules.

---

## Local Development (Without Docker)

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
DATABASE_PATH=./data/ashascribe.db uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
