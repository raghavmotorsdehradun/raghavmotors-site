"""RawRecord: one line of raw/*.jsonl or research/*.jsonl (see SPEC.md)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def _opt_str(v):
    if v is None:
        return None
    v = str(v).strip()
    return v or None


class FitmentItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    make: str | None = None
    model: str | None = None
    year_from: int | None = None
    year_to: int | None = None
    note: str | None = None

    @field_validator("make", "model", "note", mode="before")
    @classmethod
    def _s(cls, v):
        return _opt_str(v)

    @field_validator("year_from", "year_to", mode="before")
    @classmethod
    def _y(cls, v):
        if v in (None, "", "null"):
            return None
        y = int(str(v).strip()[:4])
        if not 1950 <= y <= 2035:
            raise ValueError(f"year out of range: {v}")
        return y


class RawRecord(BaseModel):
    model_config = ConfigDict(extra="allow")
    source: str
    source_ref: str
    source_type: Literal["pdf", "web", "instagram", "photo", "manual"]
    brand: str | None = None
    product_type: str | None = None
    name_raw: str | None = None
    part_number: str | None = None
    alt_part_numbers: list[str] = Field(default_factory=list)
    specs: dict[str, str] = Field(default_factory=dict)
    fitment: list[FitmentItem] = Field(default_factory=list)
    fitment_raw: list[str] = Field(default_factory=list)
    fits_all_cars: bool = False
    vehicle_segment: Literal["car", "suv", "lcv", "cv", "2w", "3w", "tractor", "unknown"] = "unknown"
    description_raw: str | None = None
    image_urls: list[str] = Field(default_factory=list)
    image_files: list[str] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"] = "low"
    notes: str | None = None

    @field_validator("brand", "product_type", "name_raw", "part_number", "description_raw", "notes", mode="before")
    @classmethod
    def _s(cls, v):
        return _opt_str(v)

    @field_validator("alt_part_numbers", "fitment_raw", "image_urls", "image_files", mode="before")
    @classmethod
    def _lst(cls, v):
        if v is None:
            return []
        if isinstance(v, (str, int)):
            v = [v]
        return [s for s in (_opt_str(x) for x in v) if s]

    @field_validator("specs", mode="before")
    @classmethod
    def _specs(cls, v):
        if v is None:
            return {}
        if not isinstance(v, dict):
            raise ValueError("specs must be an object")
        return {str(k): str(x).strip() for k, x in v.items() if x not in (None, "") and str(x).strip()}

    @field_validator("fitment", mode="before")
    @classmethod
    def _fit(cls, v):
        return v or []

    @field_validator("source_type", "vehicle_segment", "confidence", mode="before")
    @classmethod
    def _lower(cls, v):
        return v.strip().lower() if isinstance(v, str) else v

    @field_validator("fits_all_cars", mode="before")
    @classmethod
    def _bool(cls, v):
        return bool(v) if v is not None else False

    @model_validator(mode="after")
    def _has_identity(self):
        if not (self.name_raw or self.part_number):
            raise ValueError("record needs name_raw or part_number")
        return self
