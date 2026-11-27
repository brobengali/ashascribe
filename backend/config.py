"""Centralized environment-driven configuration for AshaScribe backend."""

import os
from dataclasses import dataclass


def _parse_csv_list(raw: str, default: list[str]) -> list[str]:
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return items or default


@dataclass(frozen=True)
class Settings:
    database_path: str
    gemini_api_key: str
    gemini_model: str
    gemini_api_base: str
    gemini_timeout_seconds: float
    cors_origins: list[str]
    phc_whatsapp_number: str


def load_settings() -> Settings:
    return Settings(
        database_path=os.getenv("DATABASE_PATH", "/app/data/ashascribe.db"),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        gemini_api_base=os.getenv(
            "GEMINI_API_BASE",
            "https://generativelanguage.googleapis.com/v1beta/models",
        ).rstrip("/"),
        gemini_timeout_seconds=float(os.getenv("GEMINI_TIMEOUT_SECONDS", "15.0")),
        cors_origins=_parse_csv_list(
            os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"),
            ["http://localhost:3000", "http://127.0.0.1:3000"],
        ),
        phc_whatsapp_number=os.getenv("PHC_WHATSAPP_NUMBER", "").strip(),
    )
