"""Output API server (Port 8002): serves and pushes OSCC model outputs back to the website."""
from __future__ import annotations

import asyncio
import json
import os
from typing import Any, AsyncGenerator

import anyio
import requests
import uvicorn
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

import api_store

OUTPUT_API_HOST = os.environ.get("OUTPUT_API_HOST", "0.0.0.0")
OUTPUT_API_PORT = int(os.environ.get("OUTPUT_API_PORT") or os.environ.get("PORT", "8002"))


def _format_response(record: dict[str, Any], include_input: bool = False) -> dict[str, Any]:
    payload = dict(record["output"])
    payload["delivery_status"] = record["delivery_status"]
    if record.get("delivered_at"):
        payload["delivered_at"] = record["delivered_at"]
    if include_input:
        payload["input"] = record["input"]
    return payload


def _is_truthy_param(val: str | None) -> bool:
    return (val or "").strip().lower() in {"1", "true", "yes"}


async def health(_request: Request) -> JSONResponse:
    latest = api_store.get_latest_prediction()
    return JSONResponse(
        {
            "service": "oscc-output-api",
            "status": "ok",
            "latest_request_id": latest["request_id"] if latest else None,
        }
    )


async def get_latest_output(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    record = api_store.get_latest_prediction()
    if not record:
        return JSONResponse({"error": "No predictions available yet."}, status_code=404)
    include_input = _is_truthy_param(request.query_params.get("include_input"))
    return JSONResponse(_format_response(record, include_input=include_input))


async def get_output_by_id(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    request_id = request.path_params["request_id"]
    record = api_store.get_prediction(request_id)
    if not record:
        return JSONResponse({"error": f"Prediction '{request_id}' not found."}, status_code=404)
    include_input = _is_truthy_param(request.query_params.get("include_input"))
    return JSONResponse(_format_response(record, include_input=include_input))


async def list_outputs(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    raw_limit = request.query_params.get("limit", "20")
    try:
        limit = int(raw_limit)
    except ValueError:
        return JSONResponse({"error": "Query parameter 'limit' must be an integer."}, status_code=400)
    include_input = _is_truthy_param(request.query_params.get("include_input"))
    records = api_store.list_predictions(limit=limit)
    return JSONResponse(
        {
            "count": len(records),
            "results": [_format_response(r, include_input=include_input) for r in records],
        }
    )


async def ingest_output(request: Request) -> JSONResponse:
    """Allow a remote Input API instance to store a scored result when not sharing disk."""
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    try:
        body: Any = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JSONResponse({"error": "Request body must be valid JSON."}, status_code=400)
    if not isinstance(body, dict) or not body.get("request_id") or not isinstance(body.get("output"), dict):
        return JSONResponse(
            {"error": "Payload must include 'request_id' and 'output' object."},
            status_code=400,
        )
    stored = api_store.store_completed_record(
        request_id=str(body["request_id"]),
        patient_id=body.get("patient_id"),
        created_at=str(body.get("created_at") or body["output"].get("created_at") or ""),
        normalized_input=body.get("input") if isinstance(body.get("input"), dict) else {},
        output_payload=body["output"],
        callback_url=body.get("callback_url"),
    )
    return JSONResponse({"status": "stored", "request_id": stored["request_id"]}, status_code=201)


async def send_output_to_website(request: Request) -> JSONResponse:
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    try:
        body: Any = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = {}

    if body is None:
        body = {}
    if not isinstance(body, dict):
        return JSONResponse({"error": "JSON body must be an object."}, status_code=400)

    request_id = body.get("request_id")
    record = (
        api_store.get_prediction(str(request_id))
        if request_id
        else api_store.get_latest_prediction()
    )
    if not record:
        return JSONResponse({"error": "Prediction not found to send."}, status_code=404)

    target_url = (
        str(body.get("target_url") or "").strip()
        or str(record.get("callback_url") or "").strip()
        or os.environ.get("TARGET_WEBSITE_URL", "").strip()
    )
    if not target_url:
        return JSONResponse(
            {
                "error": (
                    "No target website URL provided. Pass 'target_url' in JSON body "
                    "or set TARGET_WEBSITE_URL."
                )
            },
            status_code=400,
        )
    if not target_url.startswith(("http://", "https://")):
        return JSONResponse(
            {"error": "Field 'target_url' must start with http:// or https://."},
            status_code=400,
        )

    include_input = bool(body.get("include_input", False))
    payload = _format_response(record, include_input=include_input)
    req_id = record["request_id"]

    def _post() -> requests.Response:
        return requests.post(target_url, json=payload, timeout=10)

    try:
        resp = await anyio.to_thread.run_sync(_post)
    except requests.RequestException as exc:
        api_store.update_delivery_status(req_id, "failed", str(exc))
        return JSONResponse(
            {
                "status": "failed",
                "request_id": req_id,
                "target_url": target_url,
                "error": str(exc),
            },
            status_code=502,
        )

    if 200 <= resp.status_code < 300:
        api_store.update_delivery_status(req_id, "delivered", f"HTTP {resp.status_code}")
        return JSONResponse(
            {
                "status": "delivered",
                "request_id": req_id,
                "target_url": target_url,
                "target_status_code": resp.status_code,
                "output": payload,
            }
        )

    detail = f"HTTP {resp.status_code}: {resp.text[:200]}"
    api_store.update_delivery_status(req_id, "failed", detail)
    return JSONResponse(
        {
            "status": "failed",
            "request_id": req_id,
            "target_url": target_url,
            "target_status_code": resp.status_code,
            "detail": resp.text[:500],
        },
        status_code=502,
    )


async def stream_outputs(request: Request) -> StreamingResponse | JSONResponse:
    """Server-Sent Events stream pushing new model outputs to the website in real time."""
    if not api_store.is_authorized(request.headers):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    last_seen_key: tuple[str, str] | None = None
    latest = api_store.get_latest_prediction()
    if latest:
        last_seen_key = (latest["request_id"], latest["created_at"])

    async def event_generator() -> AsyncGenerator[str, None]:
        nonlocal last_seen_key
        yield "event: connected\ndata: {\"status\": \"listening\"}\n\n"
        while True:
            if await request.is_disconnected():
                break
            current = api_store.get_latest_prediction()
            if current:
                cur_key = (current["request_id"], current["created_at"])
                if cur_key != last_seen_key:
                    last_seen_key = cur_key
                    data_str = json.dumps(_format_response(current))
                    yield f"event: prediction\nid: {current['request_id']}\ndata: {data_str}\n\n"
            await asyncio.sleep(0.5)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )


def create_app() -> Starlette:
    api_store.init_db()
    routes = [
        Route("/", health, methods=["GET"]),
        Route("/health", health, methods=["GET"]),
        Route("/api/output", get_latest_output, methods=["GET"]),
        Route("/api/output/latest", get_latest_output, methods=["GET"]),
        Route("/api/output/stream", stream_outputs, methods=["GET"]),
        Route("/api/output/ingest", ingest_output, methods=["POST"]),
        Route("/api/output/send", send_output_to_website, methods=["POST"]),
        Route("/api/output/{request_id}", get_output_by_id, methods=["GET"]),
        Route("/api/outputs", list_outputs, methods=["GET"]),
        # Short aliases
        Route("/output", get_latest_output, methods=["GET"]),
        Route("/output/{request_id}", get_output_by_id, methods=["GET"]),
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
    uvicorn.run(app, host=OUTPUT_API_HOST, port=OUTPUT_API_PORT)
