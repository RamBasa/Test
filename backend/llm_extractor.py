"""LLM-based extraction: convert raw document text into a normalized spec sheet."""
import json
import os
import re
import uuid
from typing import Any, Dict, List, Optional

from emergentintegrations.llm.chat import LlmChat, UserMessage

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

TEAM_SCHEMAS = {
    "digital": [
        "line_id", "campaign", "platform", "placement", "format",
        "dimensions", "file_type", "max_weight", "duration", "aspect_ratio",
        "language", "market", "start_date", "end_date", "notes",
    ],
    "print": [
        "line_id", "campaign", "publication", "placement", "format",
        "trim_size", "bleed", "safe_area", "color_profile", "resolution_dpi",
        "file_type", "deadline", "market", "language", "notes",
    ],
    "video": [
        "line_id", "campaign", "platform", "placement", "format",
        "aspect_ratio", "resolution", "duration", "frame_rate", "codec",
        "audio", "language", "market", "deadline", "notes",
    ],
}


def build_system_prompt(
    team: str,
    field_mapping: Optional[Dict[str, str]] = None,
    schema_override: Optional[List[str]] = None,
) -> str:
    fields = schema_override or TEAM_SCHEMAS.get(team, TEAM_SCHEMAS["digital"])
    field_list = ", ".join(fields)
    prompt = (
        "You are an expert media production assistant. You extract structured spec-sheet line items "
        "from messy media plan documents (Excel/DOCX/PDF/PPTX text). "
        f"Target team: {team.upper()}. "
        f"Required fields per line item: {field_list}. "
        "Rules:\n"
        "- Return STRICT JSON only. No prose, no markdown.\n"
        "- Schema: {\"campaign\": string, \"line_items\": [ {field: value, ...} ], \"validation_errors\": [ {line_id: string, field: string, message: string} ] }.\n"
        "- Skip summary rows, budget totals, KPI rows. Only include actual deliverable/placement rows.\n"
        "- If a field is missing, use null and add a validation_errors entry describing what is missing.\n"
        "- Combine split cells (e.g. format and dimensions across two cells) into one field.\n"
        "- line_id must be a short code like LP_001, LP_002 in order of appearance.\n"
        "- Infer platform from context (YouTube, Meta, TikTok, Spotify, Reddit, Print publication, etc).\n"
        "- Be concise; no explanations."
    )
    if field_mapping:
        pairs = [f"'{src}' -> {tgt}" for src, tgt in field_mapping.items() if tgt and tgt != "none"]
        if pairs:
            prompt += (
                "\n\nField mapping hints (source column -> target field). "
                "Prefer these mappings when present: " + "; ".join(pairs) + "."
            )
    return prompt


def _parse_json(raw: str) -> Dict[str, Any]:
    # Extract JSON from possible markdown fencing
    m = re.search(r"\{.*\}", raw, re.DOTALL)
    if not m:
        return {"campaign": "", "line_items": [], "validation_errors": [{"line_id": "-", "field": "_raw", "message": "LLM returned no JSON"}]}
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return {"campaign": "", "line_items": [], "validation_errors": [{"line_id": "-", "field": "_raw", "message": "Invalid JSON from LLM"}]}


async def extract_spec_sheet(
    team: str,
    corpus: str,
    session_id: str,
    model: str = "gpt-5.2",
    field_mapping: Optional[Dict[str, str]] = None,
    schema_override: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Call the LLM and return normalized dict with line_items and validation_errors."""
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=build_system_prompt(
            team, field_mapping=field_mapping, schema_override=schema_override
        ),
    ).with_model("openai", model)

    msg = UserMessage(
        text=(
            "Extract the spec-sheet line items from the following media plan document. "
            "Return STRICT JSON as instructed.\n\n"
            f"DOCUMENT:\n{corpus}"
        )
    )
    response = await chat.send_message(msg)
    data = _parse_json(response if isinstance(response, str) else str(response))

    # Normalize line items
    items: List[Dict[str, Any]] = data.get("line_items", []) or []
    fields = schema_override or TEAM_SCHEMAS.get(team, TEAM_SCHEMAS["digital"])
    normalized: List[Dict[str, Any]] = []
    for idx, it in enumerate(items, start=1):
        row: Dict[str, Any] = {"id": str(uuid.uuid4())}
        # Ensure line_id present/consistent
        row["line_id"] = str(it.get("line_id") or f"LP_{idx:03d}")
        for f in fields:
            if f == "line_id":
                continue
            row[f] = it.get(f) if it.get(f) not in ("", None) else None
        normalized.append(row)

    return {
        "campaign": data.get("campaign") or "",
        "team": team,
        "line_items": normalized,
        "validation_errors": data.get("validation_errors", []) or [],
    }
