"""Input API server (Port 8001): receives website data, normalizes it, and runs the OSCC model."""
from __future__ import annotations

import json
import os
from typing import Any

import anyio
import requests
import uvicorn
from starlette.applications import Starlette
from starlette.background import BackgroundTask
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

import api_store
import predict as model_predict

INPUT_API_HOST = os.environ.get("INPUT_API_HOST", "0.0.0.0")
INPUT_API_PORT = int(os.environ.get("INPUT_API_PORT") or os.environ.get("PORT", "8001"))
OUTPUT_API_BASE_URL = os.environ.get("OUTPUT_API_BASE_URL", "http://localhost:8002").rstrip("/")
OUTPUT_API_INTERNAL_URL = os.environ.get("OUTPUT_API_INTERNAL_URL", OUTPUT_API_BASE_URL).rstrip("/")
SYNC_TO_OUTPUT_API = os.environ.get("SYNC_TO_OUTPUT_API", "").strip().lower() in {"1", "true", "yes"}


def _internal_headers() -> dict[str, str]:
    api_key = os.environ.get("API_KEY", "").strip()
    return {"X-API-Key": api_key} if api_key else {}


def _sync_record_to_output_api(
    request_id: str,
    patient_id: str | None,
    created_at: str,
    normalized_input: dict[str, Any],
    output_payload: dict[str, Any],
    callback_url: str | None,
) -> None:
    """Synchronously push scored record to remote Output API before returning output_url."""
    headers = _internal_headers()
    payload = {
        "request_id": request_id,
        "patient_id": patient_id,
        "created_at": created_at,
        "input": normalized_input,
        "output": output_payload,
        "callback_url": callback_url,
    }
    last_exc: Exception | None = None
    for _attempt in range(2):
        try:
            resp = requests.post(
                f"{OUTPUT_API_INTERNAL_URL}/api/output/ingest",
                json=payload,
                headers=headers,
                timeout=30,
            )
            resp.raise_for_status()
            return
        except Exception as exc:
            last_exc = exc
    api_store.update_delivery_status(request_id, "failed", f"Output API sync error: {last_exc}")


def _notify_output_api_push(request_id: str, callback_url: str) -> None:
    """Trigger Output API webhook delivery to the target website URL in the background."""
    try:
        requests.post(
            f"{OUTPUT_API_INTERNAL_URL}/api/output/send",
            json={"request_id": request_id, "target_url": callback_url},
            headers=_internal_headers(),
            timeout=30,
        )
    except Exception as exc:
        api_store.update_delivery_status(request_id, "failed", f"Output API notify error: {exc}")


async def health(_request: Request) -> JSONResponse:
    return JSONResponse(
        {
            "service": "oscc-input-api",
            "status": "ok",
            "model_loaded": model_predict.MODEL is not None,
            "feature_count": len(model_predict.COLS),
            "output_api_base": OUTPUT_API_BASE_URL,
        }
    )


async def schema(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    return JSONResponse(api_store.get_input_schema())


async def receive_input(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    try:
        body: Any = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JSONResponse({"error": "Request body must be valid JSON."}, status_code=400)

    if not isinstance(body, dict):
        return JSONResponse({"error": "JSON body must be an object."}, status_code=400)

    # Accept either raw patient fields at top-level or wrapped in {"data": {...}, ...}
    if isinstance(body.get("data"), dict):
        raw_record = body["data"]
        request_id = body.get("request_id")
        patient_id = body.get("patient_id") or raw_record.get("patient_id")
        callback_url = body.get("callback_url")
        raw_top_k = body.get("top_k", 6)
    else:
        raw_record = body
        request_id = body.get("request_id")
        patient_id = body.get("patient_id")
        callback_url = body.get("callback_url")
        raw_top_k = body.get("top_k", 6)

    try:
        top_k = max(1, min(int(raw_top_k), 30))
    except (TypeError, ValueError):
        return JSONResponse({"error": "Field 'top_k' must be an integer."}, status_code=400)

    if callback_url is not None:
        callback_url = str(callback_url).strip() or None
        if callback_url and not callback_url.startswith(("http://", "https://")):
            return JSONResponse(
                {"error": "Field 'callback_url' must start with http:// or https://."},
                status_code=400,
            )

    try:
        normalized = api_store.normalize_record(raw_record)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)

    raw_prediction = model_predict.predict(normalized, top_k=top_k)
    saved_output = api_store.save_prediction(
        normalized,
        raw_prediction,
        request_id=str(request_id) if request_id is not None else None,
        patient_id=str(patient_id) if patient_id is not None else None,
        callback_url=callback_url,
    )

    req_id = saved_output["request_id"]
    target_callback = callback_url or os.environ.get("TARGET_WEBSITE_URL", "").strip() or None

    if SYNC_TO_OUTPUT_API:
        await anyio.to_thread.run_sync(
            _sync_record_to_output_api,
            req_id,
            saved_output["patient_id"],
            saved_output["created_at"],
            normalized,
            saved_output,
            target_callback,
        )

    response_payload = {
        "status": "completed",
        "request_id": req_id,
        "patient_id": saved_output["patient_id"],
        "created_at": saved_output["created_at"],
        "output_url": f"{OUTPUT_API_BASE_URL}/api/output/{req_id}",
        "message": "Input received and scored. Retrieve the model output from the Output API.",
    }

    background = (
        BackgroundTask(_notify_output_api_push, req_id, target_callback)
        if target_callback
        else None
    )
    return JSONResponse(response_payload, status_code=201, background=background)


def create_app() -> Starlette:
    api_store.init_db()
    routes = [
        Route("/", health, methods=["GET"]),
        Route("/health", health, methods=["GET"]),
        Route("/schema", schema, methods=["GET"]),
        Route("/api/input", receive_input, methods=["POST"]),
        Route("/input", receive_input, methods=["POST"]),
        Route("/predict", receive_input, methods=["POST"]),
    ]
    middleware = [
        Middleware(
            CORSMiddleware,
            allow_origins=api_store.parse_cors_origins(),
            allow_methods=["GET", "POST", "OPTIONS"],
            allow_headers=["*"],
        )
    ]
    return Starlette(routes=routes, middleware=middleware)


app = create_app()

if __name__ == "__main__":
    uvicorn.run(app, host=INPUT_API_HOST, port=INPUT_API_PORT)
