# OSCC Risk Screening (college project, synthetic data)
1. `pip install -r requirements.txt`
2. Put the 4 CSVs in `data/`
3. `python train.py`   -> compares 5 models (5-fold CV), saves `model.joblib` + `metrics.json`
4. `streamlit run app.py` -> clinic form -> risk score (%), band, top contributing factors

Files: `features.py` (cleaning, shared by train+app), `train.py`, `predict.py`, `app.py`, `api_store.py`, `input_api.py`, `output_api.py`, `run_apis.py`, `website/` (`index.html` + `clinical-prediction.html` Supabase-integrated Clinical Risk Prediction module)
Bands: LOW <35%, MODERATE 35-60%, HIGH >=60% (edit in `features.py`)
NOTE: data is synthetic; the model reproduces the dataset's scoring pattern, not real clinical truth.

## Two Separate APIs for Your New Website
- **Input API (`input_api.py`, default port `8001`)**: Receives clinical input JSON from your website, normalizes missing/boolean fields, runs `predict.predict`, and stores the result.
  - `GET /health`
  - `GET /schema` (all 63 input fields, types, defaults, and dropdown options)
  - `POST /api/input` (aliases: `/input`, `/predict`)
- **Output API (`output_api.py`, default port `8002`)**: Serves or pushes the model output back to your website.
  - `GET /health`
  - `GET /api/output/{request_id}`
  - `GET /api/output` (latest prediction) / `GET /api/outputs?limit=20`
  - `GET /api/output/stream` (Server-Sent Events live stream)
  - `POST /api/output/send` (pushes output to a target website webhook URL)
  - `POST /api/output/ingest` (internal sync endpoint when Input & Output APIs run on separate hosts)

## Hosting Options
Copy `.env.example` to `.env` and set `CORS_ORIGINS` (your new website's URL), `OUTPUT_API_BASE_URL`, and optionally `API_KEY`.

### Option A: 1-Click Cloud Deploy on Render (Blueprint via `render.yaml`)
1. Deploy both APIs + Streamlit UI in one click:
   https://render.com/deploy?repo=https://github.com/shantanumarathe/oscc_project
2. After deployment, tighten `CORS_ORIGINS` on `oscc-input-api` and `oscc-output-api` in the Render dashboard to your new website's URL (and optionally set the same `API_KEY` on both).

### Option B: Docker Compose (VPS / Cloud VM)
Runs Streamlit (`8501`), Input API (`8001`), and Output API (`8002`) with a shared `oscc_storage` volume:
```bash
docker compose up -d --build
```

### Option B: Separate Cloud Web Services (Render / Railway / Fly.io)
Deploy two services from this repo:
1. **Input API service**: Start command `python input_api.py`, set `SYNC_TO_OUTPUT_API=true`, `OUTPUT_API_BASE_URL=https://<your-output-service>`, `OUTPUT_API_INTERNAL_URL=https://<your-output-service>`, `CORS_ORIGINS=https://<your-new-website>`, and `API_KEY=<secret>`.
2. **Output API service**: Start command `python output_api.py`, set `CORS_ORIGINS=https://<your-new-website>` and the same `API_KEY=<secret>`.
(Optional 3rd service for Streamlit UI: `streamlit run app.py --server.port=$PORT --server.address=0.0.0.0`.)

### Option C: Local Development
Run both APIs together:
```bash
python run_apis.py
```
Or in separate terminals: `python input_api.py` and `python output_api.py`.
