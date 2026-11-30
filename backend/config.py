"""Centralized environment-driven configuration for AshaScribe backend."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# Load local .env only outside Vercel; never overrides explicit process env vars.
_ROOT_ENV = Path(__file__).resolve().parent.parent / ".env"
_BACKEND_ENV = Path(__file__).resolve().parent / ".env"
if not os.getenv("VERCEL"):
    if _ROOT_ENV.exists():
        load_dotenv(_ROOT_ENV, override=False)
    if _BACKEND_ENV.exists():
        load_dotenv(_BACKEND_ENV, override=False)

SUPPORTED_GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
]


def _parse_csv_list(raw: str, default: list[str]) -> list[str]:
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return items or default


def _default_database_path() -> str:
    # Vercel Serverless Functions have a read-only filesystem except /tmp
    if os.getenv("VERCEL"):
        return "/tmp/ashascribe.db"
    return "/app/data/ashascribe.db"


def _default_cors_origins() -> list[str]:
    origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
    for var in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        host = os.getenv(var, "").strip()
        if host:
            url = host if host.startswith("http") else f"https://{host}"
            if url not in origins:
                origins.append(url)
    return origins


@dataclass(frozen=True)
class Settings:
    database_path: str
    gemini_api_key: str
    gemini_model: str
    gemini_fallback_models: list[str]
    gemini_interactions_url: str
    gemini_api_revision: str
    gemini_timeout_seconds: float
    cors_origins: list[str]
    phc_whatsapp_number: str


def load_settings() -> Settings:
    default_model = (
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        or "gemini-3.5-flash-lite"
    )
    fallback_raw = os.getenv(
        "GEMINI_FALLBACK_MODELS",
        ",".join(SUPPORTED_GEMINI_MODELS),
    )
    default_origins = _default_cors_origins()
    cors_raw = os.getenv("CORS_ORIGINS", "")
    return Settings(
        database_path=os.getenv("DATABASE_PATH") or _default_database_path(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=default_model,
        gemini_fallback_models=_parse_csv_list(fallback_raw, SUPPORTED_GEMINI_MODELS),
        gemini_interactions_url=os.getenv(
            "GEMINI_INTERACTIONS_URL",
            "https://generativelanguage.googleapis.com/v1/interactions",
        ).strip(),
        gemini_api_revision=os.getenv("GEMINI_API_REVISION", "2026-05-20").strip(),
        gemini_timeout_seconds=float(os.getenv("GEMINI_TIMEOUT_SECONDS", "12.0")),
        cors_origins=_parse_csv_list(cors_raw, default_origins)
        if cors_raw.strip()
        else default_origins,
        phc_whatsapp_number=os.getenv("PHC_WHATSAPP_NUMBER", "").strip(),
    )
