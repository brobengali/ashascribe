"""AshaScribe FastAPI application entrypoint."""

import asyncio
import csv
import io
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Path, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from config import SUPPORTED_GEMINI_MODELS, load_settings
from database import (
    count_visits,
    create_prescription,
    create_visit,
    delete_visit,
    get_latest_prescription_by_pin,
    get_prescription_by_token,
    init_db,
    list_visits,
    update_followup_status,
)
from extractor import (
    extract_rx,
    extract_visit,
    get_parser_mode,
    is_gemini_configured,
    patch_visit_field,
)
from models import (
    ExtractRequest,
    ExtractResponse,
    FollowupUpdate,
    HealthResponse,
    PatchFieldRequest,
    PatchFieldResponse,
    RxExtractRequest,
    RxExtractResponse,
    RxRecord,
    RxSendRequest,
    VisitCreate,
    VisitRecord,
)

settings = load_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AshaScribe Clinical API",
    description="Voice-first RCH/ANMOL visit extraction and register API for Indian ASHA workers.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.url.path.startswith(("/api/visits", "/api/rx")):
        response.headers["Cache-Control"] = "no-store"
    return response


def _safe_csv_cell(value: str) -> str:
    """Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on export."""
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{value}"
    return value


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    configured = is_gemini_configured()
    return HealthResponse(
        status="ok",
        mode=get_parser_mode(),
        gemini_configured=configured,
        active_model=settings.gemini_model if configured else None,
        available_models=SUPPORTED_GEMINI_MODELS if configured else [],
        total_visits=count_visits(),
    )


@app.post("/api/extract", response_model=ExtractResponse)
async def extract_endpoint(payload: ExtractRequest) -> ExtractResponse:
    result = await extract_visit(payload.transcript, payload.language, payload.model)
    return ExtractResponse(**result)


@app.post("/api/patch-field", response_model=PatchFieldResponse)
async def patch_field_endpoint(payload: PatchFieldRequest) -> PatchFieldResponse:
    result = await patch_visit_field(
        payload.current_record,
        payload.correction_transcript,
        payload.language,
        payload.model,
    )
    return PatchFieldResponse(**result)


@app.get("/api/visits", response_model=list[VisitRecord])
def get_visits_endpoint() -> list[VisitRecord]:
    return list_visits()


@app.post("/api/visits", response_model=VisitRecord, status_code=201)
def create_visit_endpoint(payload: VisitCreate) -> VisitRecord:
    return create_visit(payload)


@app.patch("/api/visits/{visit_id}/followup", response_model=VisitRecord)
def update_followup_endpoint(
    payload: FollowupUpdate,
    visit_id: int = Path(..., ge=1),
) -> VisitRecord:
    updated = update_followup_status(visit_id, payload.completed)
    if not updated:
        raise HTTPException(status_code=404, detail="Visit not found")
    return updated


@app.delete("/api/visits/{visit_id}")
def delete_visit_endpoint(visit_id: int = Path(..., ge=1)) -> dict[str, str]:
    deleted = delete_visit(visit_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Visit not found")
    return {"status": "deleted"}


@app.get("/api/visits/export/csv")
def export_visits_csv() -> StreamingResponse:
    visits = list_visits()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Visit Date",
            "Beneficiary Name",
            "Visit Type",
            "Gestation/Age",
            "Vitals & Symptoms",
            "Interventions",
            "Risk Flag",
            "Risk Reason",
            "Next Follow-up",
            "Raw Transcript",
        ]
    )
    for v in visits:
        writer.writerow(
            [
                _safe_csv_cell(v.visit_date),
                _safe_csv_cell(v.patient_name),
                _safe_csv_cell(v.visit_type),
                _safe_csv_cell(v.gestation_or_age),
                _safe_csv_cell(v.vitals_and_symptoms),
                _safe_csv_cell(v.interventions_given),
                _safe_csv_cell(v.risk_level),
                _safe_csv_cell(v.risk_reason),
                _safe_csv_cell(v.next_followup_date),
                _safe_csv_cell(v.raw_transcript),
            ]
        )

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="ashascribe_rch_register.csv"'
        },
    )


@app.post("/api/rx/extract", response_model=RxExtractResponse)
async def extract_rx_endpoint(payload: RxExtractRequest) -> RxExtractResponse:
    result = await extract_rx(payload.transcript, payload.language, payload.model)
    return RxExtractResponse(**result)


@app.post("/api/rx/send", response_model=RxRecord, status_code=201)
def send_rx_endpoint(payload: RxSendRequest) -> RxRecord:
    return create_prescription(payload)


@app.get("/api/rx/pin/{pin}", response_model=RxRecord)
def get_rx_by_pin_endpoint(pin: str = Path(..., pattern=r"^\d{4}$")) -> RxRecord:
    record = get_latest_prescription_by_pin(pin)
    if not record:
        raise HTTPException(status_code=404, detail="No prescription found for this PIN yet.")
    return record


@app.get("/api/rx/stream/{pin}")
async def stream_rx_by_pin(
    request: Request,
    pin: str = Path(..., pattern=r"^\d{4}$"),
    after: str = "",
) -> StreamingResponse:
    """Server-Sent Events stream pushing a live prescription when sent to a 4-digit PIN."""

    async def event_generator():
        for _ in range(16):
            if await request.is_disconnected():
                break
            record = await asyncio.to_thread(get_latest_prescription_by_pin, pin)
            if record and record.created_at > after:
                yield f"event: rx\ndata: {json.dumps(record.model_dump())}\n\n"
                return
            yield ": keepalive\n\n"
            await asyncio.sleep(1.5)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/rx/{token}", response_model=RxRecord)
def get_rx_by_token_endpoint(token: str = Path(..., min_length=4, max_length=32)) -> RxRecord:
    record = get_prescription_by_token(token)
    if not record:
        raise HTTPException(status_code=404, detail="Prescription link not found or expired.")
    return record
