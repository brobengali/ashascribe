# AshaScribe — Voice-First Register Logger for Indian ASHA Workers

AshaScribe is a mobile-first, voice-first public-health web application that enables Indian frontline health workers (**ASHA workers**) to log maternal (ANC), newborn (HBNC), and immunization home visits by speaking naturally in **Hinglish**, **Kanglish**, or **Marathi-English**—without typing English forms.

It starts end-to-end with **zero API keys** using a deterministic Python clinical parser and safety-net risk engine, while seamlessly upgrading to the **Gemini Interactions API** (`POST /v1/interactions`) with automatic failover across `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, and `gemini-3.5-flash`–`gemini-3.8-flash` when `GEMINI_API_KEY` is provided.

---

## Key Capabilities

- **Multi-Page Public Site + Voice Workspace:**
  - `/` — Overview & 1-click demo transcript launcher
  - `/workflow` — 4-step field workflow & manual portal vs. voice comparison
  - `/clinical-record` — Interactive 7-field RCH/ANMOL schema explorer
  - `/faqs` — Offline sync, voice patching, and triage FAQs
  - `/app/record`, `/app/register`, `/app/followups` — Working Voice Logger, RCH Register, and Follow-up Checklist
- **Wispr Flow & Browser Mic Input:** Auto-focused dictation dropzone with `900ms` burst-injection detection (`>= 10` characters) plus Web Speech API (`en-IN` / `hi-IN` / `kn-IN` / `mr-IN`) fallback.
- **Human-in-the-Loop Confirmation:** Spoken confirmation read-back at `0.92x` speed via `window.speechSynthesis`, missing-field highlights, and `"Speak a Fix"` single-field voice patching (`POST /api/patch-field`).
- **Deterministic High-Risk Triage Safety Net:** Runs in both AI and rule-engine modes to flag `BP >= 140/90 mmHg`, ANC edema/bleeding/convulsions, newborn fever, poor feeding, and low birth weight (`< 2.5 kg`), surfacing a 1-tap **Alert PHC Doctor (WhatsApp)** summary.
- **Offline Sync & RCH CSV Export:** Queues dictations/visits in `localStorage` when offline (`Simulate Offline` toggle or `navigator.onLine`), flushes automatically when back online, and exports formula-safe RCH/ANMOL CSV registers (`GET /api/visits/export/csv`).

---

## One-Command Docker Boot (Zero-Key Startup)

No `.env` file or external cloud database credentials are required.

```bash
docker-compose up --build
```

- **Frontend UI:** http://localhost:3000
- **Backend API & Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/health (`"mode": "rule_engine"` when `GEMINI_API_KEY` is unset; `"mode": "gemini"` when configured)
- **SQLite Persistence:** Stored in Docker volume `ashascribe_data` (`/app/data/ashascribe.db`), pre-seeded on first boot with 3 realistic ASHA visits.

To enable optional Gemini AI mode locally without committing secrets, copy `.env.example` to `.env` (gitignored) and set `GEMINI_API_KEY`:

```bash
cp .env.example .env
# Edit .env with your GEMINI_API_KEY, then:
docker-compose up --build
```

---

## Workflow Chart

```mermaid
flowchart TD
    A["ASHA Worker Voice Input (Hinglish, Kanglish, Marathi-English)"] --> B{"Input Method"}
    B -->|"Wispr Flow OS Dictation"| C["Auto-Focused Dropzone (900ms Burst Debounce)"]
    B -->|"Browser Fallback"| D["Web Speech API Tap to Speak"]
    B -->|"Quick Test"| E["1-Click Demo Transcripts"]

    C --> F{"Network Status"}
    D --> F
    E --> F

    F -->|"Offline"| G["Queue in localStorage (Pending Sync)"]
    G -->|"Back Online Auto-Flush"| H["POST /api/extract"]
    F -->|"Online"| H

    H --> I{"GEMINI_API_KEY Set?"}
    I -->|"Yes"| J["Gemini Interactions API (3.5/3.1/3.6/3.7/3.8 Flash Failover)"]
    I -->|"No or API Failure"| K["Deterministic Python Rule-Engine (glossary + clinical_rules)"]

    J --> L["Deterministic High-Risk Safety-Net Triage"]
    K --> L

    L --> M["Review 7 English RCH Fields + 0.92x Spoken Read-Back"]
    M -->|"Correction Needed"| N["Speak a Fix (POST /api/patch-field)"]
    N --> L

    M -->|"Confirm & Save"| O["Save to SQLite (POST /api/visits)"]
    O --> P["RCH / ANMOL Register + CSV Export"]
    O --> Q["Follow-up Checklist (Overdue / 7 Days / Later)"]
    L -->|"HIGH_RISK Flagged"| R["1-Tap Alert PHC Doctor via WhatsApp"]
```

---

## Architecture Overview

```text
ASHASCRIBE/
├── docker-compose.yml              # Orchestrates backend (8000) + frontend (3000) + SQLite volume
├── .env.example                    # Optional Gemini & runtime configuration template
├── backend/
│   ├── main.py                     # FastAPI endpoints, CORS, security headers, CSV export
│   ├── config.py                   # Env-driven settings & supported Gemini Flash model list
│   ├── database.py                 # SQLite initialization, CRUD, and initial RCH seed data
│   ├── models.py                   # Pydantic v2 schemas with length & ISO date validation
│   ├── extractor.py                # Dual-mode engine (Gemini Interactions API + rule fallback)
│   ├── clinical_rules.py           # Self-correction resolver, BP/age/date parsers, High-Risk rules
│   └── glossary.py                 # Indian public-health glossary & regional speech templates
└── frontend/
    ├── nginx.conf                  # Serves React SPA on :3000, security headers, /api/* proxy
    └── src/
        ├── App.tsx                 # Multi-page router, offline localStorage queue, auto-sync
        ├── api.ts                  # Typed API client & WhatsApp PHC referral URL builder
        ├── types.ts                # Shared TypeScript interfaces & demo transcripts
        ├── utils/speech.ts         # Web Speech API fallback + speechSynthesis (0.92x read-back)
        └── components/
            ├── SiteLayout.tsx      # Shared editorial header & footer for public routes
            ├── HomePage.tsx        # Hero, stats, and 1-click demo launcher (/)
            ├── WorkflowPage.tsx    # 4-step workflow cards & comparison (/workflow)
            ├── ClinicalRecordPage.tsx # Interactive 7-field schema explorer (/clinical-record)
            ├── FaqsPage.tsx        # Expandable FAQ page (/faqs)
            ├── TopBar.tsx          # Language, Gemini model selector, & Offline toggle
            ├── RecordTab.tsx       # Wispr Flow dropzone, mic, confirmation card, Speak-a-Fix
            ├── RegisterTab.tsx     # Filterable RCH/ANMOL register & CSV export
            └── FollowupsTab.tsx    # Overdue/Today, Upcoming 7 Days, Later checklist
```

---

## Wispr Flow Integration Notes

1. **Auto-Focused Dictation Dropzone:** `/app/record` opens with cursor focus directly inside the dictation textarea so an ASHA worker using **Wispr Flow** (OS-level voice dictation) can hold the Wispr Flow hotkey and speak immediately.
2. **Burst Injection Detection (900ms Debounce):** When Wispr Flow injects a transcribed block (`>= 10` characters in a single input event), AshaScribe automatically triggers extraction after a `900ms` debounce—no manual form submission needed.
3. **Browser Mic Fallback:** When Wispr Flow is not running, the central **"Tap to Speak"** button uses the browser's `SpeechRecognition` (`en-IN` with regional fallback) API.
4. **Voice Read-Back & Single-Field Patching:** Extracted English RCH fields are read back in the worker's selected language via `window.speechSynthesis`, and **"Speak a Fix"** updates only the targeted field (`POST /api/patch-field`) while re-running deterministic high-risk triage rules.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `GEMINI_API_KEY` | *(unset)* | Optional Gemini API key; enables `gemini` mode via `x-goog-api-key` header |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary Gemini Flash model for `/v1/interactions` |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.5-flash-lite,...` | Comma-separated failover chain across 3.1/3.5–3.8 Flash models |
| `DATABASE_PATH` | `/app/data/ashascribe.db` | SQLite file path |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Allowed frontend origins |
| `VITE_API_BASE_URL` | *(empty — same-origin)* | Optional backend URL when deploying frontend separately |
| `VITE_PHC_WHATSAPP_NUMBER` | *(unset)* | Optional PHC doctor WhatsApp digits for referral links |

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
npm run dev -- --port 3000
```
