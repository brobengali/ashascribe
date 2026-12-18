import json
import logging
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Iterator

import httpx

from config import load_settings
from models import RxMedication, RxRecord, RxSendRequest, VisitCreate, VisitRecord

logger = logging.getLogger(__name__)
_INITIALIZED_PATHS: set[str] = set()


def get_db_path() -> str:
    """Resolve SQLite path from settings and ensure its parent directory exists."""
    db_path = load_settings().database_path
    parent = os.path.dirname(os.path.abspath(db_path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    return db_path


def _ensure_schema_and_seed(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS visits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            visit_date TEXT NOT NULL,
            patient_name TEXT NOT NULL,
            visit_type TEXT NOT NULL,
            gestation_or_age TEXT NOT NULL DEFAULT '',
            vitals_and_symptoms TEXT NOT NULL DEFAULT '',
            interventions_given TEXT NOT NULL DEFAULT '',
            risk_level TEXT NOT NULL DEFAULT 'ROUTINE',
            risk_reason TEXT NOT NULL DEFAULT '',
            next_followup_date TEXT NOT NULL DEFAULT '',
            followup_completed INTEGER NOT NULL DEFAULT 0,
            raw_transcript TEXT NOT NULL DEFAULT '',
            language TEXT NOT NULL DEFAULT 'Hinglish',
            created_at TEXT NOT NULL
        )
        """
    )

    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS prescriptions (
            token TEXT PRIMARY KEY,
            pin TEXT NOT NULL,
            patient_name TEXT NOT NULL,
            age_or_weight TEXT NOT NULL DEFAULT '',
            diagnosis_or_symptoms TEXT NOT NULL DEFAULT '',
            medications_json TEXT NOT NULL DEFAULT '[]',
            safety_warnings_json TEXT NOT NULL DEFAULT '[]',
            risk_level TEXT NOT NULL DEFAULT 'ROUTINE',
            advice TEXT NOT NULL DEFAULT '',
            next_followup_date TEXT NOT NULL DEFAULT '',
            clinic_summary TEXT NOT NULL DEFAULT '',
            patient_regional_summary TEXT NOT NULL DEFAULT '',
            language TEXT NOT NULL DEFAULT 'Hinglish',
            raw_transcript TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_prescriptions_pin_created ON prescriptions (pin, created_at DESC)"
    )

    row = conn.execute("SELECT COUNT(*) AS cnt FROM visits").fetchone()
    if row and row["cnt"] == 0:
        _seed_initial_visits(conn)


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection configured with dict-like row access and auto-init."""
    db_path = get_db_path()
    needs_init = (
        db_path not in _INITIALIZED_PATHS
        or not os.path.exists(db_path)
        or os.path.getsize(db_path) == 0
    )
    conn = sqlite3.connect(db_path, timeout=10.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        if needs_init:
            _ensure_schema_and_seed(conn)
            _INITIALIZED_PATHS.add(db_path)
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Initialize SQLite schema and seed realistic ASHA visits if empty."""
    with get_connection() as conn:
        _ensure_schema_and_seed(conn)
        _INITIALIZED_PATHS.add(get_db_path())


def _seed_initial_visits(conn: sqlite3.Connection) -> None:
    today = date.today()
    now_iso = datetime.now(timezone.utc).isoformat()

    seeds = [
        (
            (today - timedelta(days=2)).isoformat(),
            "Kavita Sharma",
            "ANC",
            "8th month",
            "BP 150/95 mmHg, mild pedal edema",
            "IFA tablets given; advised PHC Medical Officer review",
            "HIGH_RISK",
            "Elevated blood pressure (150/95 mmHg >= 140/90) with pedal edema",
            today.isoformat(),
            0,
            "Kavita Sharma, 8th month ANC, BP 150 by 95 aur pair mein sujan hai, iron tablets diye hain.",
            "Hinglish",
            now_iso,
        ),
        (
            (today - timedelta(days=1)).isoformat(),
            "Baby of Meena Kumari",
            "Newborn",
            "7 days old",
            "Weight 2.9 kg, active, feeding well, cord dry",
            "HBNC day-7 check; exclusive breastfeeding counseling",
            "ROUTINE",
            "No danger signs detected",
            (today + timedelta(days=3)).isoformat(),
            0,
            "Meena Kumari ka 7 days newborn, weight 2.9 kg normal hai, feeding achhi hai.",
            "Hinglish",
            now_iso,
        ),
        (
            today.isoformat(),
            "Rohan Kulkarni",
            "Immunization",
            "6 weeks",
            "Weight 4.3 kg, afebrile, active",
            "OPV-1, Pentavalent-1, Rotavirus-1 administered",
            "ROUTINE",
            "Routine immunization visit",
            (today + timedelta(days=28)).isoformat(),
            0,
            "Rohan Kulkarni, 6 weeks baby, Pentavalent-1 ani OPV vaccine dili aahe, next month follow up.",
            "Marathi-English",
            now_iso,
        ),
    ]

    conn.executemany(
        """
        INSERT INTO visits (
            visit_date, patient_name, visit_type, gestation_or_age,
            vitals_and_symptoms, interventions_given, risk_level, risk_reason,
            next_followup_date, followup_completed, raw_transcript, language, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seeds,
    )


def _row_to_visit(row: sqlite3.Row) -> VisitRecord:
    return VisitRecord(
        id=row["id"],
        visit_date=row["visit_date"],
        patient_name=row["patient_name"],
        visit_type=row["visit_type"],
        gestation_or_age=row["gestation_or_age"],
        vitals_and_symptoms=row["vitals_and_symptoms"],
        interventions_given=row["interventions_given"],
        risk_level=row["risk_level"],
        risk_reason=row["risk_reason"],
        next_followup_date=row["next_followup_date"],
        followup_completed=bool(row["followup_completed"]),
        raw_transcript=row["raw_transcript"],
        language=row["language"],
        created_at=row["created_at"],
    )


def list_visits() -> list[VisitRecord]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM visits ORDER BY id DESC"
        ).fetchall()
    return [_row_to_visit(r) for r in rows]


def count_visits() -> int:
    with get_connection() as conn:
        row = conn.execute("SELECT COUNT(*) AS cnt FROM visits").fetchone()
    return int(row["cnt"]) if row else 0


def create_visit(payload: VisitCreate) -> VisitRecord:
    visit_date = payload.visit_date or date.today().isoformat()
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO visits (
                visit_date, patient_name, visit_type, gestation_or_age,
                vitals_and_symptoms, interventions_given, risk_level, risk_reason,
                next_followup_date, followup_completed, raw_transcript, language, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
            """,
            (
                visit_date,
                payload.patient_name.strip() or "Unnamed Beneficiary",
                payload.visit_type,
                payload.gestation_or_age.strip(),
                payload.vitals_and_symptoms.strip(),
                payload.interventions_given.strip(),
                payload.risk_level,
                payload.risk_reason.strip(),
                payload.next_followup_date.strip(),
                payload.raw_transcript.strip(),
                payload.language,
                created_at,
            ),
        )
        new_id = cursor.lastrowid
        row = conn.execute("SELECT * FROM visits WHERE id = ?", (new_id,)).fetchone()
    return _row_to_visit(row)


def update_followup_status(visit_id: int, completed: bool) -> VisitRecord | None:
    with get_connection() as conn:
        conn.execute(
            "UPDATE visits SET followup_completed = ? WHERE id = ?",
            (1 if completed else 0, visit_id),
        )
        row = conn.execute("SELECT * FROM visits WHERE id = ?", (visit_id,)).fetchone()
    return _row_to_visit(row) if row else None


def delete_visit(visit_id: int) -> bool:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM visits WHERE id = ?", (visit_id,))
    return cursor.rowcount > 0


def _row_to_rx(row: sqlite3.Row) -> RxRecord:
    meds_raw = json.loads(row["medications_json"] or "[]")
    warnings_raw = json.loads(row["safety_warnings_json"] or "[]")
    return RxRecord(
        token=row["token"],
        pin=row["pin"],
        rx_path=f"/rx/{row['token']}",
        patient_name=row["patient_name"],
        age_or_weight=row["age_or_weight"],
        diagnosis_or_symptoms=row["diagnosis_or_symptoms"],
        medications=[RxMedication(**m) for m in meds_raw],
        safety_warnings=[str(w) for w in warnings_raw],
        risk_level=row["risk_level"],
        advice=row["advice"],
        next_followup_date=row["next_followup_date"],
        clinic_summary=row["clinic_summary"],
        patient_regional_summary=row["patient_regional_summary"],
        language=row["language"],
        raw_transcript=row["raw_transcript"],
        created_at=row["created_at"],
    )


def _blob_config() -> tuple[str, str] | None:
    """Return (rw_token, store_id) when Vercel Blob credentials are configured."""
    token = os.getenv("BLOB_READ_WRITE_TOKEN", "").strip()
    if not token:
        return None
    store_id = os.getenv("BLOB_STORE_ID", "").strip().removeprefix("store_")
    if not store_id and token.startswith("vercel_blob_rw_"):
        parts = token.split("_")
        if len(parts) >= 4:
            store_id = parts[3]
    return (token, store_id) if store_id else (token, "")


def _blob_put_rx(pathname: str, record: RxRecord) -> None:
    """Best-effort replication of an Rx record to Vercel Blob for cross-instance sync."""
    cfg = _blob_config()
    if not cfg:
        return
    token, _ = cfg
    try:
        with httpx.Client(timeout=4.5) as client:
            resp = client.put(
                f"https://blob.vercel-storage.com/{pathname}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "x-content-type": "application/json",
                    "x-access": "private",
                    "x-add-random-suffix": "0",
                    "x-allow-overwrite": "1",
                    "x-cache-control-max-age": "0",
                },
                content=json.dumps(record.model_dump()),
            )
            if resp.status_code >= 400:
                logger.warning("Vercel Blob PUT %s failed (%s)", pathname, resp.status_code)
    except Exception as exc:
        logger.warning("Vercel Blob PUT %s error: %s", pathname, exc)


def _blob_get_rx(pathname: str) -> RxRecord | None:
    """Fetch an Rx JSON record from private Vercel Blob if configured."""
    cfg = _blob_config()
    if not cfg:
        return None
    token, store_id = cfg
    headers = {"Authorization": f"Bearer {token}", "Cache-Control": "no-store"}
    try:
        with httpx.Client(timeout=3.5) as client:
            if store_id:
                direct_url = f"https://{store_id}.private.blob.vercel-storage.com/{pathname}"
                resp = client.get(direct_url, headers=headers)
                if resp.status_code == 200:
                    return RxRecord(**resp.json())

            # Fallback lookup by prefix in case blob store access mode differs
            list_resp = client.get(
                "https://blob.vercel-storage.com",
                params={"prefix": pathname, "limit": "1"},
                headers=headers,
            )
            if list_resp.status_code == 200:
                blobs = list_resp.json().get("blobs") or []
                if blobs:
                    dl_url = blobs[0].get("downloadUrl") or blobs[0].get("url")
                    if dl_url:
                        dl_resp = client.get(dl_url, headers=headers)
                        if dl_resp.status_code == 200:
                            return RxRecord(**dl_resp.json())
    except Exception as exc:
        logger.warning("Vercel Blob GET %s error: %s", pathname, exc)
    return None


def create_prescription(payload: RxSendRequest) -> RxRecord:
    token = secrets.token_urlsafe(6).replace("-", "a").replace("_", "b")
    pin = payload.pin or f"{secrets.randbelow(9000) + 1000}"
    created_at = datetime.now(timezone.utc).isoformat()
    meds_json = json.dumps([m.model_dump() for m in payload.medications])
    warnings_json = json.dumps(payload.safety_warnings)

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO prescriptions (
                token, pin, patient_name, age_or_weight, diagnosis_or_symptoms,
                medications_json, safety_warnings_json, risk_level, advice,
                next_followup_date, clinic_summary, patient_regional_summary,
                language, raw_transcript, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                token,
                pin,
                payload.patient_name.strip() or "Unnamed Patient",
                payload.age_or_weight.strip(),
                payload.diagnosis_or_symptoms.strip(),
                meds_json,
                warnings_json,
                payload.risk_level,
                payload.advice.strip(),
                payload.next_followup_date.strip(),
                payload.clinic_summary.strip(),
                payload.patient_regional_summary.strip(),
                payload.language,
                payload.raw_transcript.strip(),
                created_at,
            ),
        )
        row = conn.execute(
            "SELECT * FROM prescriptions WHERE token = ?", (token,)
        ).fetchone()
    record = _row_to_rx(row)
    _blob_put_rx(f"rx/tokens/{record.token}.json", record)
    _blob_put_rx(f"rx/pins/{record.pin}.json", record)
    return record


def get_prescription_by_token(token: str) -> RxRecord | None:
    clean_token = token.strip()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM prescriptions WHERE token = ?", (clean_token,)
        ).fetchone()
    if row:
        return _row_to_rx(row)
    return _blob_get_rx(f"rx/tokens/{clean_token}.json")


def get_latest_prescription_by_pin(pin: str) -> RxRecord | None:
    clean_pin = pin.strip()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM prescriptions WHERE pin = ? ORDER BY created_at DESC LIMIT 1",
            (clean_pin,),
        ).fetchone()
    local_rec = _row_to_rx(row) if row else None
    blob_rec = _blob_get_rx(f"rx/pins/{clean_pin}.json")
    if blob_rec and (not local_rec or blob_rec.created_at >= local_rec.created_at):
        return blob_rec
    return local_rec
