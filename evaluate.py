"""Hold-out test: train on 80%, test on unseen 20%."""
import glob, numpy as np, pandas as pd, matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score, mean_absolute_error, roc_auc_score, confusion_matrix, classification_report
from catboost import CatBoostRegressor
import features as F

raw = pd.concat([pd.read_csv(f) for f in sorted(glob.glob("data/*.csv"))], ignore_index=True)
X = F.encode(F.clean(raw)); y = raw["oscc_probability"].values
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=7)   # 1600 train / 400 test

m = CatBoostRegressor(iterations=800, learning_rate=0.05, depth=5, random_seed=0, verbose=0).fit(Xtr, ytr)
p = np.clip(m.predict(Xte), 0, 1)

print(f"Train rows: {len(Xtr)}  |  Test rows: {len(Xte)}")
print(f"R2            : {r2_score(yte,p):.3f}")
print(f"Avg error     : {mean_absolute_error(yte,p)*100:.2f} percentage points")
print(f"AUC (>=50%)   : {roc_auc_score(yte>=0.5,p):.3f}")
bt = [F.band(v) for v in yte]; bp = [F.band(v) for v in p]
labels = ["LOW","MODERATE","HIGH"]
print("\nRisk-band confusion matrix (rows=actual, cols=predicted):")
print(pd.DataFrame(confusion_matrix(bt,bp,labels=labels),index=labels,columns=labels))
print("\n", classification_report(bt,bp,labels=labels,digits=3))

fig,ax = plt.subplots(1,2,figsize=(11,4.5))
ax[0].scatter(yte,p,s=10,alpha=.5); ax[0].plot([0,1],[0,1],"r--"); ax[0].set(xlabel="Actual score",ylabel="Predicted score",title="Predicted vs actual (test set)")
imp = pd.Series(m.get_feature_importance(),X.columns).sort_values().tail(12)
ax[1].barh(imp.index,imp.values); ax[1].set_title("Top 12 feature importances")
plt.tight_layout(); plt.savefig("evaluation.png",dpi=130); print("saved evaluation.png")