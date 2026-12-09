"""Generate website/config.js from environment variables during static site build."""
import json
import os
from pathlib import Path

DEFAULT_SUPABASE_URL = "https://vmorzlhqeeosmwkjfumm.supabase.co"
DEFAULT_SUPABASE_ANON_KEY = (
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
    "eyJpc3MiOiJzdWIiLCJyZWYiOiJ2bW9yemxocWVlb3Ntd2tqZnVtbSIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzg1NjAwMjExLCJleHAiOjIxMDExNzYyMTF9."
    "m1tmsh4u9wtY5PcMo0BrRrVeA0SOGibyhV7yIXDN7Gg"
)
DEFAULT_FIREBASE_CONFIG = {
    "apiKey": "AIzaSyBR1L9UACOdMfOHaOPerfZY1SyzPEBnEGA",
    "authDomain": "myportfolio-9096.firebaseapp.com",
    "projectId": "myportfolio-9096",
    "storageBucket": "myportfolio-9096.firebasestorage.app",
    "messagingSenderId": "1614082917",
    "appId": "1:1614082917:web:e844f4b92091986c4be78c",
    "measurementId": "G-6E9VPG1QYM",
}

app_config = {
    "SUPABASE_URL": os.environ.get("SUPABASE_URL", DEFAULT_SUPABASE_URL).rstrip("/"),
    "SUPABASE_ANON_KEY": os.environ.get("SUPABASE_ANON_KEY", DEFAULT_SUPABASE_ANON_KEY),
    "FIREBASE_CONFIG": DEFAULT_FIREBASE_CONFIG,
}

oscc_config = {
    "INPUT_API_URL": os.environ.get("INPUT_API_URL", "http://localhost:8001").rstrip("/"),
    "OUTPUT_API_URL": os.environ.get("OUTPUT_API_URL", "http://localhost:8002").rstrip("/"),
}

out_path = Path(__file__).resolve().parent / "config.js"
out_path.write_text(
    "// Auto-generated during deploy\n"
    "window.CONFIG = " + json.dumps(app_config, indent=2) + ";\n\n"
    "window.OSCC_CONFIG = " + json.dumps(oscc_config, indent=2) + ";\n",
    encoding="utf-8",
)
print(f"Wrote {out_path} with OSCC_CONFIG={oscc_config}")
