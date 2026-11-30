from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

Language = Literal["Hinglish", "Kanglish", "Marathi-English"]
VisitType = Literal["ANC", "Newborn", "Immunization", "General"]
RiskLevel = Literal["ROUTINE", "HIGH_RISK"]
ParserMode = Literal["gemini", "rule_engine"]

ISO_DATE_PATTERN = r"^$|^\d{4}-\d{2}-\d{2}$"


class ExtractRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=4000)
    language: Language = Field(default="Hinglish")
    model: Optional[str] = Field(default=None, max_length=64)

    @field_validator("transcript")
    @classmethod
    def reject_blank_transcript(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Transcript cannot be blank.")
        return cleaned


class ExtractedVisitFields(BaseModel):
    patient_name: str = Field(default="", max_length=200)
    visit_type: VisitType = "General"
    gestation_or_age: str = Field(default="", max_length=100)
    vitals_and_symptoms: str = Field(default="", max_length=500)
    interventions_given: str = Field(default="", max_length=500)
    risk_level: RiskLevel = "ROUTINE"
    risk_reason: str = Field(default="", max_length=500)
    next_followup_date: str = Field(default="", pattern=ISO_DATE_PATTERN)


class ExtractResponse(ExtractedVisitFields):
    missing_fields: list[str] = Field(default_factory=list)
    missing_field_prompt: Optional[str] = None
    regional_confirmation_reply: str = ""
    parser_mode: ParserMode = "rule_engine"
    model_used: Optional[str] = None
    raw_transcript: str = ""
    language: Language = "Hinglish"


class PatchFieldRequest(BaseModel):
    current_record: dict
    correction_transcript: str = Field(..., min_length=1, max_length=1000)
    language: Language = Field(default="Hinglish")
    model: Optional[str] = Field(default=None, max_length=64)

    @field_validator("correction_transcript")
    @classmethod
    def reject_blank_correction(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Correction transcript cannot be blank.")
        return cleaned


class PatchFieldResponse(BaseModel):
    updated_record: dict
    patched_fields: list[str]
    missing_fields: list[str] = Field(default_factory=list)
    missing_field_prompt: Optional[str] = None
    regional_confirmation_reply: str
    parser_mode: ParserMode = "rule_engine"
    model_used: Optional[str] = None


class VisitCreate(ExtractedVisitFields):
    raw_transcript: str = Field(default="", max_length=4000)
    language: Language = "Hinglish"
    visit_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class VisitRecord(ExtractedVisitFields):
    id: int
    visit_date: str
    followup_completed: bool = False
    raw_transcript: str = ""
    language: Language = "Hinglish"
    created_at: str


class FollowupUpdate(BaseModel):
    completed: bool


class HealthResponse(BaseModel):
    status: str
    mode: ParserMode
    gemini_configured: bool
    active_model: Optional[str] = None
    available_models: list[str] = Field(default_factory=list)
    total_visits: int
