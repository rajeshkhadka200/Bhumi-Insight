"""
The shape of every analysis result.

Every dashboard section returns the same envelope:
  - data:      the numbers and lists the section shows
  - findings:  short plain-language statements, each with a level
  - sources:   where the data came from, so every finding can be traced
"""

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field

# info     = neutral fact
# good     = reassuring result
# caution  = worth checking before buying
# warning  = a significant concern
FindingLevel = Literal["info", "good", "caution", "warning"]

# Optional labels (added 2026-12-25). Old results simply leave them empty.
# scope  — how far the finding reaches:
#   parcel   = about this land itself (it touches or covers the plot)
#   locality = the ward or tole around it
#   region   = the valley or a wider area
Scope = Literal["parcel", "locality", "region"]
# basis  — what kind of evidence it rests on:
#   measured     = computed by us from a dataset
#   official     = published by a government body
#   verified     = confirmed by more than one reliable source
#   reported     = from a single news or public report
#   asking_price = a seller's listing, not a sale
#   estimate     = a model or projection
#   unverified   = a claim we could not confirm
Basis = Literal["measured", "official", "verified", "reported", "asking_price", "estimate", "unverified"]
Confidence = Literal["high", "medium", "low"]


class Finding(BaseModel):
    level: FindingLevel
    title: str
    detail: str = ""
    scope: Scope | None = None
    basis: Basis | None = None
    confidence: Confidence | None = None


class Source(BaseModel):
    name: str
    url: str = ""
    note: str = ""


class SectionResult(BaseModel):
    section: str
    data: dict[str, Any]
    findings: list[Finding] = []
    sources: list[Source] = []
    generated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
