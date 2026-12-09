(() => {
  "use strict";

  const SETTINGS_KEY = "oscc_clinical_prediction_settings_v2";
  const PATIENTS_TABLE = "patients";
  const ASSESSMENTS_TABLE = "oral_clinical_assessments";
  const LESION_BUCKET = "lesion-images";

  // Exact 63 input features expected by features.py / api_store.py (model.joblib)
  const MODEL_YESNO_FIELDS = [
    "smoking", "cigarette_smoking", "bidi_smoking", "reverse_smoking", "electronic_cigarette",
    "any_chewing_habits", "tobacco_chewing", "gutkha", "khaini", "snuff", "mawa",
    "betel_nut_chewing", "betel_quid_consumption", "alcohol", "diabetes_mellitus",
    "hypertension", "hiv_infection", "tuberculosis", "bronchial_asthma", "pain_presence",
    "swelling", "burning_sensation", "bleeding_gums", "ulcer_less_than_2_weeks",
    "ulcer_greater_than_2_weeks", "halitosis", "mobility_of_associated_teeth",
    "loss_of_appetite", "weight_loss", "regional_lymph_node_palpability",
  ];

  const MODEL_CAT_NONE_FIELDS = [
    "previous_oral_diseases", "other_systemic_diseases", "lesion_location", "lesion_color",
    "lesion_shape", "lesion_surface_characteristics", "lesion_texture", "lesion_extension",
    "lymph_node_involvement", "lymph_node_laterality", "regional_lymph_node_consistency",
    "regional_lymph_node_mobility", "regional_lymph_node_shape", "regional_lymph_node_tenderness",
    "alcohol_frequency", "alcohol_quantity",
  ];

  const MODEL_NUM_ZERO_FIELDS = [
    "smoking_duration_years", "smoking_frequency_per_day", "alcohol_duration_years",
    "lesion_length_mm", "lesion_width_mm", "lesion_maximum_diameter_mm",
    "regional_lymph_node_number", "regional_lymph_node_size_mm",
  ];

  const MODEL_BASE_FIELDS = [
    "age", "sex", "occupation", "residence", "marital_status", "patient_location",
    "inter_incisal_distance_mm", "affected_teeth",
  ];

  // Fields from public.patients rendered in the Patient Profile card (read-only)
  const PATIENT_PROFILE_FIELDS = [
    { name: "patient_id", label: "Patient ID" },
    { name: "patient_name", label: "Patient Name" },
    { name: "aadhar_number", label: "Aadhar Number" },
    { name: "phone", label: "Phone" },
    { name: "email", label: "Email" },
    { name: "age", label: "Age" },
    { name: "sex", label: "Sex" },
    { name: "religion", label: "Religion" },
    { name: "occupation", label: "Occupation" },
    { name: "residence", label: "Residence" },
    { name: "marital_status", label: "Marital Status" },
    { name: "guardian_name", label: "Guardian Name" },
    { name: "guardian_phone", label: "Guardian Phone" },
    { name: "created_at", label: "Registered At", format: "datetime" },
    { name: "address", label: "Address", full: true },
  ];

  // All 11 sections covering every clinical/assessment column in public.oral_clinical_assessments
  // (including bleeding_disorders, tooth_powder, lesion_image) plus assessment metadata.
  const CLINICAL_SECTIONS = [
    {
      id: "demographics",
      number: 1,
      title: "Patient Demographic Details",
      fields: [
        { name: "id", label: "Assessment Record ID" },
        { name: "created_at", label: "Assessment Timestamp", format: "datetime" },
        { name: "patient_id", label: "Patient ID" },
        { name: "patient_name", label: "Patient Name" },
        { name: "opd_number", label: "OPD Number" },
        { name: "age", label: "Age (years)" },
        { name: "sex", label: "Sex" },
        { name: "religion", label: "Religion" },
        { name: "occupation", label: "Occupation" },
        { name: "residence", label: "Residence" },
        { name: "marital_status", label: "Marital Status" },
        { name: "patient_location", label: "Patient Location" },
        { name: "latitude", label: "Latitude" },
        { name: "longitude", label: "Longitude" },
      ],
    },
    {
      id: "smoking",
      number: 2,
      title: "Smoking Habits",
      fields: [
        { name: "smoking", label: "Smoking" },
        { name: "cigarette_smoking", label: "Cigarette Smoking" },
        { name: "bidi_smoking", label: "Bidi Smoking" },
        { name: "reverse_smoking", label: "Reverse Smoking" },
        { name: "electronic_cigarette", label: "Electronic Cigarette" },
        { name: "smoking_duration_years", label: "Smoking Duration (years)" },
        { name: "smoking_frequency_per_day", label: "Smoking Frequency / Day" },
      ],
    },
    {
      id: "chewing",
      number: 3,
      title: "Tobacco and Chewing Habits",
      fields: [
        { name: "any_chewing_habits", label: "Any Chewing Habits" },
        { name: "tobacco_chewing", label: "Tobacco Chewing" },
        { name: "gutkha", label: "Gutkha" },
        { name: "khaini", label: "Khaini" },
        { name: "snuff", label: "Snuff" },
        { name: "mawa", label: "Mawa" },
        { name: "tobacco_containing_tooth_powder", label: "Tobacco-Containing Tooth Powder" },
        { name: "tooth_powder", label: "Tooth Powder" },
        { name: "betel_nut_chewing", label: "Betel Nut Chewing" },
        { name: "betel_quid_consumption", label: "Betel Quid Consumption" },
        { name: "habit_combination", label: "Habit Combination" },
      ],
    },
    {
      id: "alcohol",
      number: 4,
      title: "Alcohol Consumption",
      fields: [
        { name: "alcohol", label: "Alcohol" },
        { name: "alcohol_duration_years", label: "Alcohol Duration (years)" },
        { name: "alcohol_frequency", label: "Alcohol Frequency" },
        { name: "alcohol_quantity", label: "Alcohol Quantity" },
      ],
    },
    {
      id: "medical_history",
      number: 5,
      title: "Medical and Systemic History",
      fields: [
        { name: "diabetes_mellitus", label: "Diabetes Mellitus" },
        { name: "hypertension", label: "Hypertension" },
        { name: "hiv_infection", label: "HIV Infection" },
        { name: "tuberculosis", label: "Tuberculosis" },
        { name: "bronchial_asthma", label: "Bronchial Asthma" },
        { name: "bleeding_disorders", label: "Bleeding Disorders" },
        { name: "previous_oral_diseases", label: "Previous Oral Diseases" },
        { name: "other_systemic_diseases", label: "Other Systemic Diseases", full: true },
      ],
    },
    {
      id: "symptoms",
      number: 6,
      title: "Clinical Symptoms",
      fields: [
        { name: "pain_presence", label: "Pain Presence" },
        { name: "swelling", label: "Swelling" },
        { name: "burning_sensation", label: "Burning Sensation" },
        { name: "bleeding_gums", label: "Bleeding Gums" },
        { name: "ulcer_less_than_2_weeks", label: "Ulcer (< 2 Weeks)" },
        { name: "ulcer_greater_than_2_weeks", label: "Ulcer (> 2 Weeks)" },
        { name: "halitosis", label: "Halitosis" },
        { name: "loss_of_appetite", label: "Loss of Appetite" },
        { name: "weight_loss", label: "Weight Loss" },
      ],
    },
    {
      id: "lesion",
      number: 7,
      title: "Oral Lesion Examination",
      fields: [
        { name: "lesion_location", label: "Lesion Location" },
        { name: "lesion_position_coords", label: "Lesion Position Coordinates" },
        { name: "lesion_color", label: "Lesion Color" },
        { name: "lesion_shape", label: "Lesion Shape" },
        { name: "lesion_surface_characteristics", label: "Surface Characteristics" },
        { name: "lesion_texture", label: "Lesion Texture" },
        { name: "lesion_length_mm", label: "Lesion Length (mm)" },
        { name: "lesion_width_mm", label: "Lesion Width (mm)" },
        { name: "lesion_maximum_diameter_mm", label: "Lesion Maximum Diameter (mm)" },
        { name: "lesion_extension", label: "Lesion Extension" },
        { name: "lesion_image", label: "Lesion Image Path" },
      ],
    },
    {
      id: "dental",
      number: 8,
      title: "Dental Examination",
      fields: [
        { name: "affected_teeth", label: "Affected Teeth (FDI)" },
        { name: "mobility_of_associated_teeth", label: "Mobility of Associated Teeth" },
      ],
    },
    {
      id: "mouth_opening",
      number: 9,
      title: "Mouth Opening Assessment",
      fields: [
        { name: "inter_incisal_distance_mm", label: "Inter-Incisal Distance (mm)" },
        { name: "mouth_opening_assessment", label: "Mouth Opening Assessment" },
      ],
    },
    {
      id: "lymph_nodes",
      number: 10,
      title: "Regional Lymph Node Examination",
      fields: [
        { name: "regional_lymph_node_palpability", label: "Regional Lymph Node Palpability" },
        { name: "lymph_node_involvement", label: "Lymph Node Involvement" },
        { name: "lymph_node_laterality", label: "Lymph Node Laterality" },
        { name: "regional_lymph_node_number", label: "Regional Lymph Node Number" },
        { name: "regional_lymph_node_consistency", label: "Regional Lymph Node Consistency" },
        { name: "regional_lymph_node_mobility", label: "Regional Lymph Node Mobility" },
        { name: "regional_lymph_node_size_mm", label: "Regional Lymph Node Size (mm)" },
        { name: "regional_lymph_node_shape", label: "Regional Lymph Node Shape" },
        { name: "regional_lymph_node_tenderness", label: "Regional Lymph Node Tenderness" },
      ],
    },
    {
      id: "existing_stage",
      number: 11,
      title: "Existing Risk Level and OSMF Stage",
      fields: [
        { name: "risk_level", label: "Existing Risk Level" },
        { name: "osmf_stage", label: "OSMF Stage" },
      ],
    },
  ];

  const ALL_ASSESSMENT_FIELDS = CLINICAL_SECTIONS.flatMap((s) => s.fields);

  let supabaseClient = null;
  let allPatients = [];
  let selectedPatient = null;
  let patientAssessments = [];
  let activeAssessment = null;
  let activeLesionSignedUrl = null;

  function cleanUrl(url) {
    return (url || "").trim().replace(/\/+$/, "");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getDefaultSettings() {
    const appCfg = window.CONFIG || {};
    const apiCfg = window.OSCC_CONFIG || {};
    return {
      supabaseUrl: cleanUrl(appCfg.SUPABASE_URL || ""),
      supabaseKey: (appCfg.SUPABASE_ANON_KEY || "").trim(),
      inputApiUrl: cleanUrl(apiCfg.INPUT_API_URL || "http://localhost:8001"),
      outputApiUrl: cleanUrl(apiCfg.OUTPUT_API_URL || "http://localhost:8002"),
      apiKey: "",
      imageApiUrl: "",
    };
  }

  function loadSettings() {
    const defaults = getDefaultSettings();
    const params = new URLSearchParams(window.location.search);
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    } catch {
      saved = {};
    }
    return {
      supabaseUrl: cleanUrl(saved.supabaseUrl || defaults.supabaseUrl),
      supabaseKey: (saved.supabaseKey || defaults.supabaseKey).trim(),
      inputApiUrl: cleanUrl(params.get("inputApi") || saved.inputApiUrl || defaults.inputApiUrl),
      outputApiUrl: cleanUrl(params.get("outputApi") || saved.outputApiUrl || defaults.outputApiUrl),
      apiKey: (saved.apiKey || defaults.apiKey || "").trim(),
      imageApiUrl: cleanUrl(saved.imageApiUrl || defaults.imageApiUrl || ""),
    };
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function buildApiHeaders(settings, withJson = false) {
    const headers = {};
    if (withJson) headers["Content-Type"] = "application/json";
    if (settings.apiKey) headers["X-API-Key"] = settings.apiKey;
    return headers;
  }

  function generateRequestId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID().replace(/-/g, "");
    }
    return `req_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
  }

  function formatDisplayValue(val, format) {
    if (val === null || val === undefined || val === "") return "";
    if (format === "datetime") {
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString("en-IN");
    }
    return String(val);
  }

  function setStatusPill(id, label, state, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("ok", "err");
    if (state === true) el.classList.add("ok");
    if (state === false) el.classList.add("err");
    el.innerHTML = `<span class="dot"></span> ${label}: <strong>${escapeHtml(text)}</strong>`;
  }

  function showGlobalAlert(message, type = "info") {
    const banner = document.getElementById("global-alert");
    if (!message) {
      banner.classList.add("hidden");
      banner.textContent = "";
      return;
    }
    banner.className = `status ${type === "error" ? "error" : type === "success" ? "ok" : ""}`;
    banner.textContent = message;
  }

  function initSupabaseClient(settings) {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase JS client failed to load.");
    }
    if (!settings.supabaseUrl || !settings.supabaseKey) {
      throw new Error("Supabase URL or Anon Key is missing in config.js.");
    }
    supabaseClient = window.supabase.createClient(settings.supabaseUrl, settings.supabaseKey);
    return supabaseClient;
  }

  function createReadonlyField(spec, idPrefix) {
    const wrapper = document.createElement("div");
    wrapper.className = `field${spec.full ? " full" : ""}`;

    const label = document.createElement("label");
    label.setAttribute("for", `${idPrefix}-${spec.name}`);
    label.textContent = spec.label;
    wrapper.appendChild(label);

    const input = spec.full ? document.createElement("textarea") : document.createElement("input");
    if (!spec.full) input.type = "text";
    else input.rows = 2;
    input.id = `${idPrefix}-${spec.name}`;
    input.name = spec.name;
    input.className = "db-readonly";
    input.readOnly = true;
    input.disabled = true;
    input.placeholder = "—";
    wrapper.appendChild(input);

    return wrapper;
  }

  function renderPatientProfileFields() {
    const container = document.getElementById("patient-profile-fields");
    container.innerHTML = "";
    PATIENT_PROFILE_FIELDS.forEach((spec) => {
      container.appendChild(createReadonlyField(spec, "profile-field"));
    });
  }

  function renderClinicalSections() {
    const container = document.getElementById("clinical-sections-container");
    container.innerHTML = "";

    CLINICAL_SECTIONS.forEach((section) => {
      const card = document.createElement("section");
      card.className = "card section-card";
      card.dataset.sectionId = section.id;

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "section-toggle";
      toggle.setAttribute("aria-expanded", "true");
      toggle.innerHTML = `
        <span class="section-toggle-left">
          <span class="section-num">${section.number}</span>
          <strong>${escapeHtml(section.title)}</strong>
        </span>
        <span class="hint">${section.fields.length} fields · Read-only</span>
      `;
      toggle.addEventListener("click", () => {
        const collapsed = card.classList.toggle("collapsed");
        toggle.setAttribute("aria-expanded", String(!collapsed));
      });

      const body = document.createElement("div");
      body.className = "section-body";
      const grid = document.createElement("div");
      grid.className = "grid";

      section.fields.forEach((spec) => {
        grid.appendChild(createReadonlyField(spec, "form"));
      });

      body.appendChild(grid);
      card.appendChild(toggle);
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  function renderPatientList(filterText = "", errorMessage = "") {
    const listEl = document.getElementById("patientList");
    listEl.innerHTML = "";

    if (errorMessage) {
      listEl.innerHTML = `<div class="patient-empty">${escapeHtml(errorMessage)}</div>`;
      return;
    }

    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? allPatients.filter((p) =>
          [p.patient_id, p.patient_name, p.phone, p.aadhar_number, p.address, p.occupation]
            .some((v) => String(v || "").toLowerCase().includes(q))
        )
      : allPatients;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="patient-empty">No matching patients found in <code>${PATIENTS_TABLE}</code>.</div>`;
      return;
    }

    filtered.forEach((patient) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "patient-option";
      btn.setAttribute("role", "option");
      if (selectedPatient && selectedPatient.patient_id === patient.patient_id) {
        btn.classList.add("active");
      }
      const details = [
        patient.age ? `Age: ${patient.age}` : null,
        patient.sex || null,
        patient.phone ? `Phone: ${patient.phone}` : null,
        patient.aadhar_number ? `Aadhar: ${patient.aadhar_number}` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      btn.innerHTML = `
        <div class="patient-option-top">
          <span class="patient-option-name">${escapeHtml(patient.patient_name || "Unnamed Patient")}</span>
          <span class="patient-option-id">${escapeHtml(patient.patient_id || "No ID")}</span>
        </div>
        <div class="patient-option-sub">${escapeHtml(details || "Click to load patient profile & assessments")}</div>
      `;
      btn.addEventListener("click", () => selectPatient(patient));
      listEl.appendChild(btn);
    });
  }

  async function fetchPatientsDirectory() {
    const settings = loadSettings();
    const countBadge = document.getElementById("patient-count-badge");
    setStatusPill("supabase-pill", "Supabase", null, "Loading...");

    try {
      const client = initSupabaseClient(settings);
      const { data, error } = await client
        .from(PATIENTS_TABLE)
        .select("*")
        .order("patient_id", { ascending: true });

      if (error) throw error;

      allPatients = Array.isArray(data) ? data : [];
      countBadge.textContent = `${allPatients.length} patient${allPatients.length === 1 ? "" : "s"}`;
      setStatusPill("supabase-pill", "Supabase", true, "Connected");
      renderPatientList(document.getElementById("patientSearch").value);
    } catch (err) {
      const msg = err?.message || "Failed to load patients.";
      setStatusPill("supabase-pill", "Supabase", false, "Error");
      countBadge.textContent = "Unavailable";
      showGlobalAlert(
        `Supabase patient load failed (${msg}). Check SUPABASE_URL, SUPABASE_ANON_KEY, and RLS SELECT policies in Connections.`,
        "error"
      );
      renderPatientList("", msg);
    }
  }

  function populatePatientProfile(patient) {
    const card = document.getElementById("patient-profile-card");
    if (!patient) {
      card.classList.add("hidden");
      return;
    }

    document.getElementById("profile-patient-name").textContent = patient.patient_name || "—";
    document.getElementById("profile-patient-id").textContent = patient.patient_id || "—";
    document.getElementById("profile-opd-number").textContent = activeAssessment?.opd_number || "—";
    document.getElementById("profile-contact").textContent =
      [patient.phone, patient.aadhar_number].filter(Boolean).join(" · ") || "—";

    PATIENT_PROFILE_FIELDS.forEach((spec) => {
      const el = document.getElementById(`profile-field-${spec.name}`);
      if (el) el.value = formatDisplayValue(patient[spec.name], spec.format);
    });

    card.classList.remove("hidden");
  }

  async function getLesionImageUrl(path, expiresInSec = 3600) {
    if (!path) return null;
    const str = String(path).trim();
    if (!str) return null;
    if (/^(https?:\/\/|data:image\/)/i.test(str)) return str;
    if (!supabaseClient) return null;

    const { data, error } = await supabaseClient.storage
      .from(LESION_BUCKET)
      .createSignedUrl(str, expiresInSec);
    return error ? null : data?.signedUrl || null;
  }

  async function renderLesionImagePanel(assessment) {
    const imgEl = document.getElementById("lesion-image-el");
    const emptyEl = document.getElementById("lesion-image-empty");
    const statusPill = document.getElementById("lesion-image-status-pill");
    const pathEl = document.getElementById("lesion-image-path");
    const rawPath = assessment?.lesion_image;

    activeLesionSignedUrl = null;
    imgEl.classList.add("hidden");
    imgEl.removeAttribute("src");
    emptyEl.classList.remove("hidden");

    if (!rawPath || !String(rawPath).trim()) {
      pathEl.textContent = "Not recorded (NULL)";
      statusPill.textContent = "No image";
      emptyEl.textContent = "No lesion image path recorded in oral_clinical_assessments.lesion_image for this assessment.";
      return;
    }

    pathEl.textContent = String(rawPath);
    statusPill.textContent = "Loading signed URL...";
    emptyEl.textContent = "Fetching lesion image from Supabase Storage...";

    try {
      const signedUrl = await getLesionImageUrl(rawPath, 3600);
      if (!signedUrl) {
        statusPill.textContent = "Unavailable";
        emptyEl.textContent = "Could not generate signed URL for lesion image (verify bucket 'lesion-images' permissions).";
        return;
      }

      activeLesionSignedUrl = signedUrl;
      imgEl.onload = () => {
        imgEl.classList.remove("hidden");
        emptyEl.classList.add("hidden");
        statusPill.textContent = "Image loaded";
      };
      imgEl.onerror = () => {
        imgEl.classList.add("hidden");
        emptyEl.classList.remove("hidden");
        statusPill.textContent = "Load error";
        emptyEl.textContent = "Lesion image failed to load from the signed storage URL.";
      };
      imgEl.src = signedUrl;
    } catch {
      statusPill.textContent = "Load error";
      emptyEl.textContent = "Unexpected error resolving lesion image.";
    }
  }

  function resetInlinePredictionPanel() {
    document.getElementById("inline-prediction-status").textContent =
      'Click "Predict OSCC Risk" above to run prediction.';
    document.getElementById("inline-result-box").classList.add("hidden");
    document.getElementById("submit-status-text").textContent =
      "Ready to run OSCC risk prediction for the selected assessment.";
  }

  function applyAssessmentToForm(assessment) {
    activeAssessment = assessment || null;
    document.getElementById("profile-opd-number").textContent = assessment?.opd_number || "—";

    ALL_ASSESSMENT_FIELDS.forEach((spec) => {
      const el = document.getElementById(`form-${spec.name}`);
      if (el) el.value = formatDisplayValue(assessment ? assessment[spec.name] : null, spec.format);
    });

    const formEl = document.getElementById("clinical-form");
    if (assessment) {
      formEl.classList.remove("hidden");
      resetInlinePredictionPanel();
      renderLesionImagePanel(assessment);
    } else {
      formEl.classList.add("hidden");
    }
  }

  function renderAssessmentButtons(assessments) {
    const pickerCard = document.getElementById("assessment-picker-card");
    const countPill = document.getElementById("assessment-count-pill");
    const hintEl = document.getElementById("assessment-picker-hint");
    const buttonsEl = document.getElementById("assessment-buttons");
    buttonsEl.innerHTML = "";

    if (assessments.length <= 1) {
      pickerCard.classList.add("hidden");
      return;
    }

    pickerCard.classList.remove("hidden");
    countPill.textContent = `${assessments.length} assessments found`;
    hintEl.textContent =
      "Multiple assessments exist for this patient. Choose an assessment below to view its clinical fields and run a prediction:";

    assessments.forEach((row, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `assessment-choice-btn${activeAssessment && activeAssessment.id === row.id ? " active" : ""}`;
      const dateStr = row.created_at ? new Date(row.created_at).toLocaleString("en-IN") : "Unknown date";
      const badgeTag = index === 0 ? " (Latest)" : "";
      btn.innerHTML = `
        <strong>Assessment #${assessments.length - index}${badgeTag} · OPD: ${escapeHtml(row.opd_number || "—")}</strong>
        <small>${escapeHtml(dateStr)}${row.lesion_image ? " · Has lesion image" : ""}</small>
      `;
      btn.addEventListener("click", () => {
        buttonsEl.querySelectorAll(".assessment-choice-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        applyAssessmentToForm(row);
      });
      buttonsEl.appendChild(btn);
    });
  }

  async function selectPatient(patient) {
    selectedPatient = patient;
    activeAssessment = null;
    patientAssessments = [];
    renderPatientList(document.getElementById("patientSearch").value);
    populatePatientProfile(patient);
    document.getElementById("assessment-picker-card").classList.add("hidden");
    document.getElementById("clinical-form").classList.add("hidden");

    showGlobalAlert(`Loading clinical assessments for ${patient.patient_name} (${patient.patient_id})...`, "info");

    try {
      const client = initSupabaseClient(loadSettings());
      const { data, error } = await client
        .from(ASSESSMENTS_TABLE)
        .select("*")
        .eq("patient_id", patient.patient_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      patientAssessments = Array.isArray(data) ? data : [];
      if (!patientAssessments.length) {
        showGlobalAlert(
          `Loaded patient profile for ${patient.patient_name} (${patient.patient_id}), but no records exist in oral_clinical_assessments yet.`,
          "info"
        );
        return;
      }

      // Open latest by default; if multiple exist, show buttons to switch between them
      applyAssessmentToForm(patientAssessments[0]);
      renderAssessmentButtons(patientAssessments);

      const countMsg =
        patientAssessments.length > 1
          ? `Found ${patientAssessments.length} clinical assessments — choose any assessment button below or use the latest.`
          : `Auto-loaded single clinical assessment (OPD: ${patientAssessments[0].opd_number}).`;
      showGlobalAlert(`Selected ${patient.patient_name} (${patient.patient_id}). ${countMsg}`, "success");
    } catch (err) {
      showGlobalAlert(`Failed to fetch clinical assessments: ${err?.message || err}`, "error");
    }
  }

  // Maps the auto-fetched assessment (+ patient fallback if needed) into the exact
  // 63 feature keys expected by features.py / api_store.py for the CatBoost model.
  function mapFormToCatBoostPayload(assessment, patient = null) {
    const src = assessment || {};
    const p = patient || {};
    const modelData = {};

    for (const key of MODEL_BASE_FIELDS) {
      modelData[key] = src[key] ?? p[key] ?? null;
    }
    modelData.tooth_powder =
      src.tooth_powder ?? src.tobacco_containing_tooth_powder ?? null;

    for (const key of MODEL_YESNO_FIELDS) {
      modelData[key] = src[key] ?? null;
    }
    for (const key of MODEL_CAT_NONE_FIELDS) {
      modelData[key] = src[key] ?? null;
    }
    for (const key of MODEL_NUM_ZERO_FIELDS) {
      modelData[key] = src[key] ?? null;
    }

    return {
      patient_id: src.patient_id || p.patient_id || null,
      data: modelData,
    };
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 45000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s (${url})`);
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function checkApiHealth() {
    const settings = loadSettings();
    setStatusPill("input-api-pill", "API 1", null, "Checking...");
    setStatusPill("output-api-pill", "API 2", null, "Checking...");

    const probe = async (baseUrl, pillId, label) => {
      try {
        const res = await fetchWithTimeout(
          `${baseUrl}/health`,
          { headers: buildApiHeaders(settings) },
          15000
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStatusPill(pillId, label, true, "Online");
      } catch {
        setStatusPill(pillId, label, false, "Offline / Waking");
      }
    };

    await Promise.all([
      probe(settings.inputApiUrl, "input-api-pill", "API 1"),
      probe(settings.outputApiUrl, "output-api-pill", "API 2"),
    ]);
  }

  async function pollPredictionFromApi2(outputApiUrl, requestId, settings) {
    const maxAttempts = 15;
    const pollIntervalMs = 750;
    const targetUrl = `${outputApiUrl}/api/output/${encodeURIComponent(requestId)}`;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const res = await fetchWithTimeout(
        targetUrl,
        { headers: buildApiHeaders(settings) },
        20000
      );

      if (res.status === 404 && attempt < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, pollIntervalMs));
        continue;
      }

      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error(`API 2 returned invalid JSON (HTTP ${res.status}).`);
      }

      if (!res.ok) throw new Error(data?.error || `API 2 failed with HTTP ${res.status}`);
      if (data.request_id !== requestId) {
        throw new Error("API 2 returned a mismatched request ID.");
      }
      return data;
    }

    throw new Error("Timed out waiting for API 2 to return the generated prediction.");
  }

  // Exact probability classification thresholds:
  // 0% to 30% inclusive -> LOW RISK
  // Above 30% to 60% inclusive -> MODERATE RISK
  // Above 60% to 100% -> HIGH RISK
  function classifyProbability(apiOutput) {
    let probPercent;
    if (typeof apiOutput.score === "number" && Number.isFinite(apiOutput.score)) {
      probPercent = apiOutput.score <= 1 ? apiOutput.score * 100 : apiOutput.score;
    } else if (typeof apiOutput.score_percent === "number" && Number.isFinite(apiOutput.score_percent)) {
      probPercent = apiOutput.score_percent;
    } else {
      throw new Error("API 2 response did not include a valid numeric prediction score.");
    }

    const clamped = Math.max(0, Math.min(100, probPercent));
    if (clamped <= 30) {
      return {
        probabilityPercent: clamped,
        categoryKey: "LOW",
        classification: "LOW RISK",
        explanation:
          "The CatBoost model estimated a risk probability in the 0%–30% range from the patient's clinical assessment profile. Routine follow-up and preventive counseling remain advisable.",
      };
    }
    if (clamped <= 60) {
      return {
        probabilityPercent: clamped,
        categoryKey: "MODERATE",
        classification: "MODERATE RISK",
        explanation:
          "The CatBoost model estimated an intermediate risk probability (>30%–60%) based on the clinical assessment profile. Closer oral examination and targeted specialist review are recommended.",
      };
    }
    return {
      probabilityPercent: clamped,
      categoryKey: "HIGH",
      classification: "HIGH RISK",
      explanation:
        "The CatBoost model estimated an elevated risk probability (>60%–100%) reflecting high-risk clinical features. Prompt specialist oral oncology evaluation and biopsy/histopathology are strongly indicated.",
    };
  }

  function renderInlineAndModalResult(assessment, apiOutput, imagePrediction = null) {
    const classified = classifyProbability(apiOutput);

    // Inline result card below Predict button (next to lesion image)
    document.getElementById("inline-prediction-status").textContent =
      `Completed (Request ID: ${apiOutput.request_id})`;
    document.getElementById("inline-result-box").classList.remove("hidden");
    document.getElementById("inline-score-value").textContent =
      `${classified.probabilityPercent.toFixed(2)}%`;

    const inlineBadge = document.getElementById("inline-risk-badge");
    inlineBadge.textContent = classified.classification;
    inlineBadge.className = `modal-category-badge risk-${classified.categoryKey}`;

    document.getElementById("inline-model-note").textContent = imagePrediction
      ? `CatBoost Clinical Score: ${classified.probabilityPercent.toFixed(2)}% · External Image Model: ${JSON.stringify(imagePrediction)}`
      : "Scored by deployed CatBoost clinical model (API 1 -> API 2).";

    // Modal result
    document.getElementById("modal-patient-name").textContent =
      assessment.patient_name || selectedPatient?.patient_name || "—";
    document.getElementById("modal-patient-id").textContent =
      assessment.patient_id || selectedPatient?.patient_id || "—";
    document.getElementById("modal-opd-number").textContent = assessment.opd_number || "—";

    const lesionStrip = document.getElementById("modal-lesion-strip");
    if (activeLesionSignedUrl) {
      document.getElementById("modal-lesion-thumb").src = activeLesionSignedUrl;
      document.getElementById("modal-lesion-caption").textContent = assessment.lesion_image || "Attached image";
      lesionStrip.classList.remove("hidden");
    } else {
      lesionStrip.classList.add("hidden");
    }

    document.getElementById("modal-score-percent").textContent =
      `${classified.probabilityPercent.toFixed(2)}%`;
    document.getElementById("modal-risk-box").className =
      `modal-risk-box risk-${classified.categoryKey}`;

    const badge = document.getElementById("modal-risk-badge");
    badge.textContent = classified.classification;
    badge.className = `modal-category-badge risk-${classified.categoryKey}`;

    const meter = document.getElementById("modal-meter-fill");
    meter.style.width = `${classified.probabilityPercent.toFixed(2)}%`;
    meter.style.background =
      classified.categoryKey === "HIGH"
        ? "#ef4444"
        : classified.categoryKey === "MODERATE"
        ? "#f59e0b"
        : "#10b981";

    document.getElementById("modal-explanation").textContent = classified.explanation;
    document.getElementById("modal-request-id").textContent = apiOutput.request_id || "—";

    const driversList = document.getElementById("modal-drivers-list");
    driversList.innerHTML = "";
    const drivers = Array.isArray(apiOutput.top_drivers) ? apiOutput.top_drivers : [];
    const maxImpact = Math.max(1, ...drivers.map((d) => Math.abs(Number(d.impact_points) || 0)));

    if (!drivers.length) {
      driversList.innerHTML = `<p class="hint">No feature attribution drivers returned.</p>`;
    } else {
      drivers.forEach((d) => {
        const impact = Number(d.impact_points) || 0;
        const isUp = impact >= 0;
        const widthPct = Math.min(100, (Math.abs(impact) / maxImpact) * 100);
        const row = document.createElement("div");
        row.className = "driver-row";
        row.innerHTML = `
          <div class="driver-top">
            <span><strong>${escapeHtml(d.label || d.feature)}</strong></span>
            <span class="driver-effect ${isUp ? "up" : "down"}">
              ${isUp ? "+" : ""}${impact.toFixed(1)} pts (${escapeHtml(d.effect || "")})
            </span>
          </div>
          <div class="driver-bar-track">
            <div class="driver-bar-fill ${isUp ? "up" : "down"}" style="width: ${widthPct}%"></div>
          </div>
        `;
        driversList.appendChild(row);
      });
    }

    document.getElementById("result-modal").classList.remove("hidden");
  }

  function closeResultModal() {
    document.getElementById("result-modal").classList.add("hidden");
  }

  async function queryOptionalImageModel(settings) {
    if (!settings.imageApiUrl || !activeLesionSignedUrl) return null;
    const res = await fetchWithTimeout(
      settings.imageApiUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: activeLesionSignedUrl,
          lesion_image: activeAssessment?.lesion_image || null,
          patient_id: activeAssessment?.patient_id || selectedPatient?.patient_id || null,
        }),
      },
      30000
    );
    if (!res.ok) throw new Error(`Image Model API failed (HTTP ${res.status})`);
    return res.json();
  }

  async function handlePredictSubmit(event) {
    event.preventDefault();
    if (!activeAssessment) {
      showGlobalAlert("Select a patient with a clinical assessment first.", "error");
      return;
    }

    const predictBtn = document.getElementById("predict-btn");
    const spinner = document.getElementById("predict-spinner");
    const btnLabel = document.getElementById("predict-btn-label");
    const statusText = document.getElementById("submit-status-text");

    const settings = loadSettings();
    const requestId = generateRequestId();
    const mappedPayload = {
      request_id: requestId,
      ...mapFormToCatBoostPayload(activeAssessment, selectedPatient),
    };

    predictBtn.disabled = true;
    spinner.classList.remove("hidden");
    btnLabel.textContent = "Predicting...";
    showGlobalAlert("", "info");

    try {
      statusText.textContent = "Step 1/2: Submitting clinical profile to CatBoost API 1...";
      document.getElementById("inline-prediction-status").textContent = "Sending to API 1...";

      const res1 = await fetchWithTimeout(
        `${settings.inputApiUrl}/api/input`,
        {
          method: "POST",
          headers: buildApiHeaders(settings, true),
          body: JSON.stringify(mappedPayload),
        },
        45000
      );

      let api1Body;
      try {
        api1Body = await res1.json();
      } catch {
        throw new Error(`API 1 returned invalid JSON (HTTP ${res1.status}).`);
      }

      if (!res1.ok) {
        throw new Error(api1Body?.error || `API 1 rejected request (HTTP ${res1.status}).`);
      }

      const returnedReqId = api1Body.request_id || requestId;
      statusText.textContent = `Step 2/2: Retrieving prediction (${returnedReqId}) from API 2...`;
      document.getElementById("inline-prediction-status").textContent = "Retrieving from API 2...";

      const [api2Result, imageResult] = await Promise.all([
        pollPredictionFromApi2(settings.outputApiUrl, returnedReqId, settings),
        queryOptionalImageModel(settings).catch((imgErr) => ({ error: imgErr.message })),
      ]);

      statusText.textContent = "Prediction completed successfully.";
      renderInlineAndModalResult(activeAssessment, api2Result, imageResult);
    } catch (err) {
      const msg = err?.message || "Prediction workflow failed.";
      statusText.textContent = `Prediction failed: ${msg}`;
      document.getElementById("inline-prediction-status").textContent = `Failed: ${msg}`;
      showGlobalAlert(`Prediction error: ${msg}`, "error");
    } finally {
      predictBtn.disabled = false;
      spinner.classList.add("hidden");
      btnLabel.textContent = "Predict OSCC Risk";
    }
  }

  function populateSettingsFields() {
    const s = loadSettings();
    document.getElementById("cfg-supabase-url").value = s.supabaseUrl;
    document.getElementById("cfg-supabase-key").value = s.supabaseKey;
    document.getElementById("cfg-input-url").value = s.inputApiUrl;
    document.getElementById("cfg-output-url").value = s.outputApiUrl;
    document.getElementById("cfg-api-key").value = s.apiKey;
    document.getElementById("cfg-image-api-url").value = s.imageApiUrl;
  }

  function readSettingsFields() {
    return {
      supabaseUrl: cleanUrl(document.getElementById("cfg-supabase-url").value),
      supabaseKey: document.getElementById("cfg-supabase-key").value.trim(),
      inputApiUrl: cleanUrl(document.getElementById("cfg-input-url").value),
      outputApiUrl: cleanUrl(document.getElementById("cfg-output-url").value),
      apiKey: document.getElementById("cfg-api-key").value.trim(),
      imageApiUrl: cleanUrl(document.getElementById("cfg-image-api-url").value),
    };
  }

  function clearSelection() {
    selectedPatient = null;
    patientAssessments = [];
    activeAssessment = null;
    activeLesionSignedUrl = null;
    document.getElementById("patientSearch").value = "";
    renderPatientList("");
    document.getElementById("patient-profile-card").classList.add("hidden");
    document.getElementById("assessment-picker-card").classList.add("hidden");
    document.getElementById("clinical-form").classList.add("hidden");
    showGlobalAlert("", "info");
  }

  function wireEvents() {
    const settingsPanel = document.getElementById("settings-panel");
    document.getElementById("toggle-settings-btn").addEventListener("click", () => {
      settingsPanel.classList.toggle("hidden");
    });

    document.getElementById("reset-cfg-btn").addEventListener("click", () => {
      localStorage.removeItem(SETTINGS_KEY);
      populateSettingsFields();
    });

    document.getElementById("local-api-btn").addEventListener("click", () => {
      document.getElementById("cfg-input-url").value = "http://localhost:8001";
      document.getElementById("cfg-output-url").value = "http://localhost:8002";
    });

    document.getElementById("test-connections-btn").addEventListener("click", async () => {
      saveSettings(readSettingsFields());
      showGlobalAlert("", "info");
      await Promise.all([fetchPatientsDirectory(), checkApiHealth()]);
    });

    document.getElementById("save-settings-btn").addEventListener("click", async () => {
      saveSettings(readSettingsFields());
      settingsPanel.classList.add("hidden");
      showGlobalAlert("", "info");
      await Promise.all([fetchPatientsDirectory(), checkApiHealth()]);
    });

    const searchInput = document.getElementById("patientSearch");
    searchInput.addEventListener("input", () => {
      renderPatientList(searchInput.value);
    });

    document.getElementById("reload-patients-btn").addEventListener("click", () => {
      showGlobalAlert("", "info");
      fetchPatientsDirectory();
    });

    document.getElementById("clear-selection-btn").addEventListener("click", clearSelection);

    document.getElementById("expand-all-btn").addEventListener("click", () => {
      document.querySelectorAll(".section-card").forEach((card) => {
        card.classList.remove("collapsed");
        card.querySelector(".section-toggle")?.setAttribute("aria-expanded", "true");
      });
    });

    document.getElementById("collapse-all-btn").addEventListener("click", () => {
      document.querySelectorAll(".section-card").forEach((card) => {
        card.classList.add("collapsed");
        card.querySelector(".section-toggle")?.setAttribute("aria-expanded", "false");
      });
    });

    document.getElementById("clinical-form").addEventListener("submit", handlePredictSubmit);
    document.getElementById("modal-close-x").addEventListener("click", closeResultModal);
    document.getElementById("modal-close-btn").addEventListener("click", closeResultModal);
    document.getElementById("modal-new-btn").addEventListener("click", () => {
      closeResultModal();
      clearSelection();
      document.getElementById("patientSearch").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("result-modal").addEventListener("click", (evt) => {
      if (evt.target.id === "result-modal") closeResultModal();
    });

    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape") closeResultModal();
    });
  }

  window.OSCCClinicalPrediction = {
    classifyProbability,
    mapFormToCatBoostPayload,
    CLINICAL_SECTIONS,
    PATIENT_PROFILE_FIELDS,
  };

  renderPatientProfileFields();
  renderClinicalSections();
  populateSettingsFields();
  wireEvents();
  fetchPatientsDirectory();
  checkApiHealth();
})();
