import glob, json, joblib, numpy as np, pandas as pd, warnings; warnings.filterwarnings("ignore")
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score, mean_absolute_error, roc_auc_score
from lightgbm import LGBMRegressor
from xgboost import XGBRegressor
from catboost import CatBoostRegressor
import features as F

files = sorted(glob.glob("data/*.csv"))
raw = pd.concat([pd.read_csv(f) for f in files], ignore_index=True)
y = raw["oscc_probability"].values
X = F.encode(F.clean(raw)); cols = list(X.columns)
print(f"rows={len(X)} features={X.shape[1]}")
hi = (y >= 0.5).astype(int)   # "likely cancer" label used only for AUC reporting

models = {
 "Ridge (baseline)": make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-2,3,20))),
 "RandomForest": RandomForestRegressor(500, min_samples_leaf=2, random_state=0, n_jobs=-1),
 "LightGBM": LGBMRegressor(n_estimators=600, learning_rate=0.03, num_leaves=15, min_child_samples=15,
                           subsample=0.8, subsample_freq=1, colsample_bytree=0.7, reg_lambda=2, random_state=0, verbose=-1),
 "XGBoost": XGBRegressor(n_estimators=600, learning_rate=0.03, max_depth=4, subsample=0.8,
                         colsample_bytree=0.7, reg_lambda=2, random_state=0),
 "CatBoost": CatBoostRegressor(iterations=800, learning_rate=0.05, depth=5, random_seed=0, verbose=0),
}
kf = KFold(5, shuffle=True, random_state=42)
res = {}
for n, m in models.items():
    p = np.clip(cross_val_predict(m, X, y, cv=kf), 0, 1)
    res[n] = dict(R2=r2_score(y,p), MAE=mean_absolute_error(y,p), AUC_ge50=roc_auc_score(hi,p), oof=p)
    print(f"{n:18s} R2={res[n]['R2']:.3f}  MAE={res[n]['MAE']:.4f}  AUC(p>=0.5)={res[n]['AUC_ge50']:.3f}")

best = min(res, key=lambda k: res[k]["MAE"]); print("BEST:", best)
final = models[best].fit(X, y)
joblib.dump({"model": final, "columns": cols, "name": best}, "model.joblib")
json.dump({k:{a:round(b,4) for a,b in v.items() if a!="oof"} for k,v in res.items()}, open("metrics.json","w"), indent=1)

# feature importance plot-free summary
try:
    import shap
    expl = shap.TreeExplainer(final); sv = expl.shap_values(X)
    imp = pd.Series(np.abs(sv).mean(0), cols).sort_values(ascending=False).head(15)
    print("\nTop drivers (mean |SHAP|):\n", imp.round(4))
except Exception as e: print("SHAP skipped:", e)
