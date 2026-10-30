import joblib, numpy as np, pandas as pd, shap, features as F
_b = joblib.load("model.joblib"); MODEL, COLS = _b["model"], _b["columns"]
_expl = shap.TreeExplainer(MODEL)
def predict(record: dict, top_k=6):
    x = F.encode(F.clean(pd.DataFrame([record])), COLS)
    p = float(np.clip(MODEL.predict(x)[0], 0, 1))
    sv = _expl.shap_values(x)[0]
    drivers = sorted(zip(COLS, sv), key=lambda t: -abs(t[1]))[:top_k]
    return {"score": p, "band": F.band(p), "drivers": [(c, float(v)) for c, v in drivers]}
