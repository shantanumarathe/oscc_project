"""Shared cleaning + feature engineering (used by training AND the app)."""
import numpy as np, pandas as pd

YESNO = ["smoking","cigarette_smoking","bidi_smoking","reverse_smoking","electronic_cigarette",
 "any_chewing_habits","tobacco_chewing","gutkha","khaini","snuff","mawa","betel_nut_chewing",
 "betel_quid_consumption","alcohol","diabetes_mellitus","hypertension","hiv_infection","tuberculosis",
 "bronchial_asthma","pain_presence","swelling","burning_sensation","bleeding_gums",
 "ulcer_less_than_2_weeks","ulcer_greater_than_2_weeks","halitosis","mobility_of_associated_teeth",
 "loss_of_appetite","weight_loss","regional_lymph_node_palpability"]
CAT_NONE = ["previous_oral_diseases","other_systemic_diseases","lesion_location","lesion_color","lesion_shape",
 "lesion_surface_characteristics","lesion_texture","lesion_extension","lymph_node_involvement",
 "lymph_node_laterality","regional_lymph_node_consistency","regional_lymph_node_mobility",
 "regional_lymph_node_shape","regional_lymph_node_tenderness","alcohol_frequency","alcohol_quantity"]
NUM_ZERO = ["smoking_duration_years","smoking_frequency_per_day","alcohol_duration_years","lesion_length_mm",
 "lesion_width_mm","lesion_maximum_diameter_mm","regional_lymph_node_number","regional_lymph_node_size_mm"]
BASE_CAT = ["sex","occupation","residence","marital_status","patient_location"]
ALL_INPUTS = ["age","sex","occupation","residence","marital_status","patient_location","inter_incisal_distance_mm",
  "tooth_powder","affected_teeth"] + YESNO + CAT_NONE + NUM_ZERO
# columns deliberately NOT used: ids/names/coords/date (noise), religion (no signal, fairness),
# osmf_stage + mouth_opening_assessment (derived from inter-incisal distance), risk_level (derived from target)

def clean(df: pd.DataFrame) -> pd.DataFrame:
    d = df.copy()
    if "tobacco_containing_tooth_powder" in d:
        d["tooth_powder"] = d["tobacco_containing_tooth_powder"]
    d["tooth_powder"] = d["tooth_powder"].fillna("No").replace({"Danth Manjan": "Danth Manjan"})
    for c in YESNO: d[c] = d[c].map({"Yes":1,"No":0}).fillna(0).astype(int)
    for c in CAT_NONE: d[c] = d[c].fillna("None").astype(str)
    for c in NUM_ZERO: d[c] = pd.to_numeric(d[c], errors="coerce").fillna(0)
    d["affected_teeth"] = d["affected_teeth"].fillna("").astype(str).apply(lambda s: len(s.split()))
    f = pd.DataFrame(index=d.index)
    f["age"] = d["age"]; f["inter_incisal_distance_mm"] = d["inter_incisal_distance_mm"]
    for c in BASE_CAT + ["tooth_powder"]: f[c] = d[c].astype(str)
    for c in YESNO + CAT_NONE + NUM_ZERO + ["affected_teeth"]: f[c] = d[c]
    # engineered
    f["has_lesion"] = (d["lesion_location"] != "None").astype(int)
    f["smoking_load"] = d["smoking_duration_years"] * d["smoking_frequency_per_day"]
    chew = ["tobacco_chewing","gutkha","khaini","snuff","mawa","betel_nut_chewing","betel_quid_consumption"]
    f["n_habits"] = d[["smoking","any_chewing_habits","alcohol"]].sum(axis=1)
    f["n_chewing_types"] = d[chew].sum(axis=1)
    f["n_systemic"] = d[["diabetes_mellitus","hypertension","hiv_infection","tuberculosis","bronchial_asthma"]].sum(axis=1)
    f["n_symptoms"] = d[["pain_presence","swelling","burning_sensation","bleeding_gums","halitosis","loss_of_appetite","weight_loss"]].sum(axis=1)
    return f

CAT_COLS = None
def encode(f: pd.DataFrame, columns=None):
    x = pd.get_dummies(f, dtype=float)
    if columns is not None: x = x.reindex(columns=columns, fill_value=0.0)
    return x

BANDS = [(0.35,"LOW"),(0.60,"MODERATE"),(1.01,"HIGH")]
def band(p):
    for t,n in BANDS:
        if p < t: return n
