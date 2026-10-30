# OSCC Risk Screening (college project, synthetic data)
1. `pip install -r requirements.txt`
2. Put the 4 CSVs in `data/`
3. `python train.py`   -> compares 5 models (5-fold CV), saves `model.joblib` + `metrics.json`
4. `streamlit run app.py` -> clinic form -> risk score (%), band, top contributing factors
Files: features.py (cleaning, shared by train+app), train.py, predict.py, app.py
Bands: LOW <35%, MODERATE 35-60%, HIGH >=60% (edit in features.py)
NOTE: data is synthetic; the model reproduces the dataset's scoring pattern, not real clinical truth.
