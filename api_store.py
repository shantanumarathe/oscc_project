"""Shared input normalization, schema metadata, and SQLite prediction store for Input & Output APIs."""
from __future__ import annotations

import hmac
import json
import math
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import features as F

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "predictions.db"

DISCLAIMER = (
    "Decision-support prototype trained on SYNTHETIC data. Not a diagnosis. "
    "Biopsy/histopathology is required for confirmation."
)

FIELD_OPTIONS: dict[str, list[str]] = {
    "sex": ["Male", "Female", "Other"],
    "marital_status": ["Married", "Single", "Unmarried", "Widowed", "Divorced"],
    "tooth_powder": ["No", "Yes", "Danth Manjan"],
    "alcohol_frequency": ["None", "Occasional", "Weekly", "Daily"],
    "alcohol_quantity": ["None", "30 Ml", "60 Ml", "90 Ml+", "180 Ml+"],
    "previous_oral_diseases": ["None", "Periodontitis", "Leukoplakia", "OSMF", "Keratosis"],
    "other_systemic_diseases": ["None", "Thyroid Disorder", "Gastritis", "Anemia", "Arthritis"],
    "lesion_location": [
        "None", "Hard Palate", "Right Buccal Mucosa", "Left Buccal Mucosa",
        "Tongue", "Floor of Mouth", "Upper Lip", "Lower Lip",
        "Gingiva", "Retromolar Area", "Soft Palate",
    ],
    "lesion_color": ["None", "White", "Red-White", "Red", "Pigmented", "Normal"],
    "lesion_shape": ["None", "Irregular", "Ill-defined", "Oval", "Regular"],
    "lesion_surface_characteristics": ["None", "Rough", "Ulcerated", "Smooth", "Nodular"],
    "lesion_texture": ["None", "Firm", "Soft", "Indurated"],
    "lesion_extension": ["None", "Localized", "Regional", "Extensive"],
    "lymph_node_involvement": ["None", "Submental", "Submandibular", "Cervical", "Multiple"],
    "lymph_node_laterality": ["None", "Unilateral", "Bilateral"],
    "regional_lymph_node_consistency": ["None", "Soft", "Firm", "Hard"],
    "regional_lymph_node_mobility": ["None", "Mobile", "Fixed"],
    "regional_lymph_node_shape": ["None", "Oval", "Round"],
    "regional_lymph_node_tenderness": ["None", "No", "Yes"],
}

BASE_CAT_DEFAULTS: dict[str, str] = {
    "sex": "Male",
    "occupation": "Unknown",
    "residence": "Rural",
    "marital_status": "Married",
    "patient_location": "Unknown",
}


def parse_cors_origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "*").strip()
    if not raw or raw == "*":
        return ["*"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def is_authorized(headers: Any) -> bool:
    """Validate optional API_KEY against X-API-Key or Bearer token (open if API_KEY is unset)."""
    expected = os.environ.get("API_KEY", "").strip()
    if not expected:
        return True
    provided = (headers.get("x-api-key") or "").strip()
    if not provided:
        auth = (headers.get("authorization") or "").strip()
        if auth.lower().startswith("bearer "):
            provided = auth[7:].strip()
    return bool(provided) and hmac.compare_digest(provided, expected)


def get_db_path() -> Path:
    return Path(os.environ.get("OSCC_DB_PATH", str(DEFAULT_DB_PATH)))


def _connect() -> sqlite3.Connection:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                request_id TEXT PRIMARY KEY,
                patient_id TEXT,
                created_at TEXT NOT NULL,
                status TEXT NOT NULL,
                input_json TEXT NOT NULL,
                output_json TEXT NOT NULL,
                callback_url TEXT,
                delivery_status TEXT NOT NULL DEFAULT 'not_configured',
                delivery_detail TEXT,
                delivered_at TEXT
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_predictions_created_at ON predictions(created_at DESC)"
        )
        conn.commit()


def _to_yes_no(value: Any) -> str:
    if isinstance(value, bool):
        return "Yes" if value else "No"
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return "Yes" if value == 1 else "No"
    if isinstance(value, str):
        cleaned = value.strip().lower()
        if cleaned in {"yes", "y", "true", "1"}:
            return "Yes"
        if cleaned in {"no", "n", "false", "0", ""}:
            return "No"
    return "No"


def _to_number(value: Any, field: str, default: float) -> float:
    if value is None or value == "":
        return default
    try:
        num = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Field '{field}' must be numeric, got {value!r}") from exc
    if not math.isfinite(num):
        raise ValueError(f"Field '{field}' must be a finite number, got {value!r}")
    if num < 0:
        raise ValueError(f"Field '{field}' must be non-negative, got {num}")
    return num


def normalize_record(raw: dict[str, Any]) -> dict[str, Any]:
    """Validate and fill defaults so partial or full website payloads work with features.clean."""
    if not isinstance(raw, dict):
        raise ValueError("Input payload must be a JSON object.")

    record: dict[str, Any] = {}
    record["age"] = _to_number(raw.get("age"), "age", 45.0)
    if record["age"] < 1 or record["age"] > 120:
        raise ValueError("Field 'age' must be between 1 and 120.")

    record["inter_incisal_distance_mm"] = _to_number(
        raw.get("inter_incisal_distance_mm"), "inter_incisal_distance_mm", 40.0
    )

    tooth_powder = raw.get("tooth_powder", raw.get("tobacco_containing_tooth_powder", "No"))
    record["tooth_powder"] = "No" if tooth_powder in (None, "") else str(tooth_powder)

    affected = raw.get("affected_teeth", "")
    if isinstance(affected, list):
        record["affected_teeth"] = " ".join(str(x).strip() for x in affected if str(x).strip())
    else:
        record["affected_teeth"] = "" if affected is None else str(affected)

    for col, default in BASE_CAT_DEFAULTS.items():
        val = raw.get(col)
        record[col] = default if val in (None, "") else str(val)

    for col in F.YESNO:
        record[col] = _to_yes_no(raw.get(col, "No"))

    for col in F.CAT_NONE:
        val = raw.get(col)
        record[col] = "None" if val in (None, "") else str(val)

    for col in F.NUM_ZERO:
        record[col] = _to_number(raw.get(col), col, 0.0)

    if raw.get("lesion_maximum_diameter_mm") in (None, ""):
        record["lesion_maximum_diameter_mm"] = max(
            record["lesion_length_mm"], record["lesion_width_mm"]
        )

    return record


def format_prediction_output(
    request_id: str,
    created_at: str,
    raw_prediction: dict[str, Any],
    patient_id: str | None = None,
) -> dict[str, Any]:
    """Build a clean, frontend-friendly output payload from predict.predict() results."""
    score = float(raw_prediction["score"])
    band = str(raw_prediction["band"])
    drivers = [
        {
            "feature": feature,
            "label": feature.replace("_", " "),
            "effect": "raises risk" if val > 0 else "lowers risk",
            "impact_points": round(float(val) * 100.0, 2),
            "shap_value": round(float(val), 6),
        }
        for feature, val in raw_prediction.get("drivers", [])
    ]
    return {
        "request_id": request_id,
        "patient_id": patient_id,
        "created_at": created_at,
        "score": round(score, 6),
        "score_percent": round(score * 100.0, 2),
        "band": band,
        "risk_level": band,
        "top_drivers": drivers,
        "disclaimer": DISCLAIMER,
    }


def save_prediction(
    normalized_input: dict[str, Any],
    raw_prediction: dict[str, Any],
    *,
    request_id: str | None = None,
    patient_id: str | None = None,
    callback_url: str | None = None,
) -> dict[str, Any]:
    init_db()
    req_id = (request_id or "").strip() or uuid.uuid4().hex
    created_at = datetime.now(timezone.utc).isoformat()
    output_payload = format_prediction_output(
        request_id=req_id,
        created_at=created_at,
        raw_prediction=raw_prediction,
        patient_id=patient_id,
    )
    return store_completed_record(
        request_id=req_id,
        patient_id=patient_id,
        created_at=created_at,
        normalized_input=normalized_input,
        output_payload=output_payload,
        callback_url=callback_url,
    )


def store_completed_record(
    *,
    request_id: str,
    patient_id: str | None,
    created_at: str,
    normalized_input: dict[str, Any],
    output_payload: dict[str, Any],
    callback_url: str | None = None,
) -> dict[str, Any]:
    """Persist an already-formatted prediction record (used locally and by /api/output/ingest)."""
    init_db()
    delivery_status = "pending" if callback_url else "not_configured"
    with _connect() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO predictions (
                request_id, patient_id, created_at, status,
                input_json, output_json, callback_url, delivery_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                request_id,
                patient_id,
                created_at,
                "completed",
                json.dumps(normalized_input),
                json.dumps(output_payload),
                callback_url,
                delivery_status,
            ),
        )
        conn.commit()
    return output_payload


def _row_to_record(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "request_id": row["request_id"],
        "patient_id": row["patient_id"],
        "created_at": row["created_at"],
        "status": row["status"],
        "callback_url": row["callback_url"],
        "delivery_status": row["delivery_status"],
        "delivery_detail": row["delivery_detail"],
        "delivered_at": row["delivered_at"],
        "input": json.loads(row["input_json"]),
        "output": json.loads(row["output_json"]),
    }


def get_prediction(request_id: str) -> dict[str, Any] | None:
    init_db()
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM predictions WHERE request_id = ?", (request_id,)
        ).fetchone()
    return _row_to_record(row) if row else None


def get_latest_prediction() -> dict[str, Any] | None:
    init_db()
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM predictions ORDER BY created_at DESC LIMIT 1"
        ).fetchone()
    return _row_to_record(row) if row else None


def list_predictions(limit: int = 20) -> list[dict[str, Any]]:
    init_db()
    safe_limit = max(1, min(int(limit), 200))
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM predictions ORDER BY created_at DESC LIMIT ?", (safe_limit,)
        ).fetchall()
    return [_row_to_record(r) for r in rows]


def update_delivery_status(request_id: str, status: str, detail: str | None = None) -> None:
    init_db()
    delivered_at = datetime.now(timezone.utc).isoformat() if status == "delivered" else None
    with _connect() as conn:
        conn.execute(
            """
            UPDATE predictions
            SET delivery_status = ?, delivery_detail = ?, delivered_at = COALESCE(?, delivered_at)
            WHERE request_id = ?
            """,
            (status, detail, delivered_at, request_id),
        )
        conn.commit()


def get_input_schema() -> dict[str, Any]:
    fields: list[dict[str, Any]] = [
        {"name": "age", "type": "number", "default": 45, "min": 1, "max": 120},
        {
            "name": "inter_incisal_distance_mm",
            "type": "number",
            "default": 40,
            "min": 0,
            "max": 100,
        },
        {
            "name": "tooth_powder",
            "type": "categorical",
            "default": "No",
            "options": FIELD_OPTIONS["tooth_powder"],
            "alias": "tobacco_containing_tooth_powder",
        },
        {"name": "affected_teeth", "type": "string", "default": ""},
    ]
    for col, default in BASE_CAT_DEFAULTS.items():
        entry: dict[str, Any] = {"name": col, "type": "string", "default": default}
        if col in FIELD_OPTIONS:
            entry["type"] = "categorical"
            entry["options"] = FIELD_OPTIONS[col]
        fields.append(entry)
    for col in F.YESNO:
        fields.append({"name": col, "type": "yes_no", "default": "No", "options": ["No", "Yes"]})
    for col in F.CAT_NONE:
        entry = {"name": col, "type": "categorical", "default": "None"}
        if col in FIELD_OPTIONS:
            entry["options"] = FIELD_OPTIONS[col]
        fields.append(entry)
    for col in F.NUM_ZERO:
        fields.append({"name": col, "type": "number", "default": 0})
    return {
        "total_fields": len(fields),
        "bands": [{"max_exclusive": t, "band": name} for t, name in F.BANDS],
        "fields": fields,
    }
