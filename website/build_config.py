"""Generate website/config.js from environment variables during static site build."""
import json
import os
from pathlib import Path

config = {
    "INPUT_API_URL": os.environ.get("INPUT_API_URL", "http://localhost:8001").rstrip("/"),
    "OUTPUT_API_URL": os.environ.get("OUTPUT_API_URL", "http://localhost:8002").rstrip("/"),
}

out_path = Path(__file__).resolve().parent / "config.js"
out_path.write_text(
    "// Auto-generated during deploy\nwindow.OSCC_CONFIG = "
    + json.dumps(config, indent=2)
    + ";\n",
    encoding="utf-8",
)
print(f"Wrote {out_path} with {config}")
