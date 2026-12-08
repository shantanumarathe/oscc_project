"""Launch both the Input API (port 8001) and Output API (port 8002) together."""
from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


def main() -> int:
    input_port = os.environ.get("INPUT_API_PORT", "8001")
    output_port = os.environ.get("OUTPUT_API_PORT", "8002")

    input_proc = subprocess.Popen([sys.executable, str(BASE_DIR / "input_api.py")])
    output_proc = subprocess.Popen([sys.executable, str(BASE_DIR / "output_api.py")])

    print(f"Input API started  -> http://localhost:{input_port}")
    print(f"Output API started -> http://localhost:{output_port}")
    print("Press Ctrl+C to stop both servers.")

    def _shutdown(*_args: object) -> None:
        for proc in (input_proc, output_proc):
            if proc.poll() is None:
                proc.terminate()

    signal.signal(signal.SIGINT, _shutdown)
    signal.signal(signal.SIGTERM, _shutdown)

    try:
        while True:
            in_rc = input_proc.poll()
            out_rc = output_proc.poll()
            if in_rc is not None or out_rc is not None:
                _shutdown()
                return in_rc if in_rc is not None else (out_rc or 0)
            time.sleep(0.5)
    except KeyboardInterrupt:
        _shutdown()
        for proc in (input_proc, output_proc):
            proc.wait(timeout=5)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
