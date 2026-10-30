import streamlit as st, pandas as pd
import features as F
from predict import predict
st.set_page_config(page_title="Oral Cancer Risk Screening", layout="wide")
st.title("Oral Cancer (OSCC) Risk Screening")
st.warning("Decision-support prototype trained on SYNTHETIC data. Not a diagnosis. Biopsy/histopathology is required for confirmation.")
Y = ["No","Yes"]; r = {}
with st.form("f"):
    t1,t2,t3,t4,t5 = st.tabs(["Demographics","Habits","History & Symptoms","Lesion","Lymph nodes & Mouth opening"])
    with t1:
        c = st.columns(3)
        r["age"] = c[0].number_input("Age",1,110,45); r["sex"]=c[1].selectbox("Sex",["Male","Female","Other"])
        r["marital_status"]=c[2].selectbox("Marital status",["Married","Single","Unmarried","Widowed","Divorced"])
        r["occupation"]=c[0].text_input("Occupation","Farmer"); r["residence"]=c[1].text_input("Residence","Rural")
        r["patient_location"]=c[2].text_input("Location","Amravati")
    with t2:
        c = st.columns(4)
        for i,k in enumerate(["smoking","cigarette_smoking","bidi_smoking","reverse_smoking","electronic_cigarette","any_chewing_habits","tobacco_chewing","gutkha","khaini","snuff","mawa","betel_nut_chewing","betel_quid_consumption","alcohol"]):
            r[k]=c[i%4].selectbox(k.replace("_"," ").title(),Y,key=k)
        r["tooth_powder"]=c[0].selectbox("Tobacco tooth powder",["No","Yes","Danth Manjan"])
        r["smoking_duration_years"]=c[1].number_input("Smoking duration (yrs)",0,80,0); r["smoking_frequency_per_day"]=c[2].number_input("Smokes/day",0,100,0)
        r["alcohol_duration_years"]=c[3].number_input("Alcohol duration (yrs)",0,80,0)
        r["alcohol_frequency"]=c[0].selectbox("Alcohol frequency",["None","Occasional","Weekly","Daily"])
        r["alcohol_quantity"]=c[1].selectbox("Alcohol quantity",["None","30 Ml","60 Ml","90 Ml+","180 Ml+"])
    with t3:
        c = st.columns(4)
        for i,k in enumerate(["diabetes_mellitus","hypertension","hiv_infection","tuberculosis","bronchial_asthma","pain_presence","swelling","burning_sensation","bleeding_gums","ulcer_less_than_2_weeks","ulcer_greater_than_2_weeks","halitosis","mobility_of_associated_teeth","loss_of_appetite","weight_loss"]):
            r[k]=c[i%4].selectbox(k.replace("_"," ").title(),Y,key=k)
        r["previous_oral_diseases"]=c[0].selectbox("Previous oral disease",["None","Periodontitis","Leukoplakia","OSMF","Keratosis"])
        r["other_systemic_diseases"]=c[1].selectbox("Other systemic disease",["None","Thyroid Disorder","Gastritis","Anemia","Arthritis"])
    with t4:
        c = st.columns(4)
        r["lesion_location"]=c[0].selectbox("Location",["None","Hard Palate","Right Buccal Mucosa","Left Buccal Mucosa","Tongue","Floor of Mouth","Upper Lip","Lower Lip","Gingiva","Retromolar Area","Soft Palate"])
        r["lesion_color"]=c[1].selectbox("Colour",["None","White","Red-White","Red","Pigmented","Normal"])
        r["lesion_shape"]=c[2].selectbox("Shape",["None","Irregular","Ill-defined","Oval","Regular"])
        r["lesion_surface_characteristics"]=c[3].selectbox("Surface",["None","Rough","Ulcerated","Smooth","Nodular"])
        r["lesion_texture"]=c[0].selectbox("Texture",["None","Firm","Soft","Indurated"])
        r["lesion_extension"]=c[1].selectbox("Extension",["None","Localized","Regional","Extensive"])
        r["lesion_length_mm"]=c[2].number_input("Length (mm)",0.0,100.0,0.0); r["lesion_width_mm"]=c[3].number_input("Width (mm)",0.0,100.0,0.0)
        r["lesion_maximum_diameter_mm"]=max(r["lesion_length_mm"],r["lesion_width_mm"])
        r["affected_teeth"]=c[0].text_input("Affected teeth (FDI, space-separated)","")
    with t5:
        c = st.columns(4)
        r["inter_incisal_distance_mm"]=c[0].number_input("Inter-incisal distance (mm)",0,70,40)
        r["regional_lymph_node_palpability"]=c[1].selectbox("Lymph nodes palpable",Y)
        r["lymph_node_involvement"]=c[2].selectbox("Involvement",["None","Submental","Submandibular","Cervical","Multiple"])
        r["lymph_node_laterality"]=c[3].selectbox("Laterality",["None","Unilateral","Bilateral"])
        r["regional_lymph_node_number"]=c[0].number_input("Number",0,20,0); r["regional_lymph_node_size_mm"]=c[1].number_input("Size (mm)",0,80,0)
        r["regional_lymph_node_consistency"]=c[2].selectbox("Consistency",["None","Soft","Firm","Hard"])
        r["regional_lymph_node_mobility"]=c[3].selectbox("Mobility",["None","Mobile","Fixed"])
        r["regional_lymph_node_shape"]=c[0].selectbox("Shape ",["None","Oval","Round"]); r["regional_lymph_node_tenderness"]=c[1].selectbox("Tenderness",["None","No","Yes"])
    go = st.form_submit_button("Calculate risk", type="primary")
if go:
    for k in F.YESNO: r[k] = r[k] if isinstance(r[k], str) else r[k]
    out = predict(r)
    colr = {"LOW":"green","MODERATE":"orange","HIGH":"red"}[out["band"]]
    a,b = st.columns(2)
    a.metric("Cancer risk confidence score", f"{out['score']*100:.1f}%"); b.markdown(f"### Risk band: :{colr}[{out['band']}]")
    st.progress(min(out["score"],1.0))
    st.subheader("Top factors behind this score")
    st.dataframe(pd.DataFrame([{"Factor":c.replace('_',' '),"Effect":("raises risk" if v>0 else "lowers risk"),"Impact (pts)":round(v*100,1)} for c,v in out["drivers"]]),hide_index=True)
