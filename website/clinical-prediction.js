(() => {
  "use strict";

  const SETTINGS_KEY = "oscc_clinical_prediction_settings_v1";
  const TABLE_NAME = "oral_clinical_assessments";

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

  // All 11 clinical sections covering every column in public.oral_clinical_assessments
  // except database-generated `id` and `created_at`.
  const CLINICAL_SECTIONS = [
    {
      id: "demographics",
      number: 1,
      title: "Patient Demographic Details",
      fields: [
        { name: "patient_id", label: "Patient ID", type: "text", required: true, maxLength: 100 },
        { name: "patient_name", label: "Patient Name", type: "text", required: true, maxLength: 255 },
        { name: "opd_number", label: "OPD Number", type: "text", required: true, maxLength: 100 },
        { name: "age", label: "Age (years)", type: "number", required: true, integer: true, min: 1, max: 120 },
        { name: "sex", label: "Sex", type: "select", required: true, options: ["Male", "Female", "Other"] },
        { name: "religion", label: "Religion", type: "text", maxLength: 50 },
        { name: "occupation", label: "Occupation", type: "text", maxLength: 255 },
        { name: "residence", label: "Residence", type: "select", options: ["Rural", "Urban", "Semi-Urban"] },
        { name: "marital_status", label: "Marital Status", type: "select", options: ["Married", "Single", "Unmarried", "Widowed", "Divorced"] },
        { name: "patient_location", label: "Patient Location", type: "text" },
        { name: "latitude", label: "Latitude", type: "number", step: "0.0000001" },
        { name: "longitude", label: "Longitude", type: "number", step: "0.0000001" },
      ],
    },
    {
      id: "smoking",
      number: 2,
      title: "Smoking Habits",
      fields: [
        { name: "smoking", label: "Smoking", type: "yesno", required: true },
        { name: "cigarette_smoking", label: "Cigarette Smoking", type: "yesno" },
        { name: "bidi_smoking", label: "Bidi Smoking", type: "yesno" },
        { name: "reverse_smoking", label: "Reverse Smoking", type: "yesno" },
        { name: "electronic_cigarette", label: "Electronic Cigarette", type: "yesno" },
        { name: "smoking_duration_years", label: "Smoking Duration (years)", type: "number", integer: true, min: 0 },
        { name: "smoking_frequency_per_day", label: "Smoking Frequency / Day", type: "number", integer: true, min: 0 },
      ],
    },
    {
      id: "chewing",
      number: 3,
      title: "Tobacco and Chewing Habits",
      fields: [
        { name: "any_chewing_habits", label: "Any Chewing Habits", type: "yesno", required: true },
        { name: "tobacco_chewing", label: "Tobacco Chewing", type: "yesno" },
        { name: "gutkha", label: "Gutkha", type: "yesno" },
        { name: "khaini", label: "Khaini", type: "yesno" },
        { name: "snuff", label: "Snuff", type: "yesno" },
        { name: "mawa", label: "Mawa", type: "yesno" },
        { name: "tobacco_containing_tooth_powder", label: "Tobacco-Containing Tooth Powder", type: "select", options: ["No", "Yes", "Danth Manjan"] },
        { name: "betel_nut_chewing", label: "Betel Nut Chewing", type: "yesno" },
        { name: "betel_quid_consumption", label: "Betel Quid Consumption", type: "yesno" },
        { name: "habit_combination", label: "Habit Combination Summary", type: "text" },
      ],
    },
    {
      id: "alcohol",
      number: 4,
      title: "Alcohol Consumption",
      fields: [
        { name: "alcohol", label: "Alcohol Consumption", type: "yesno", required: true },
        { name: "alcohol_duration_years", label: "Alcohol Duration (years)", type: "number", integer: true, min: 0 },
        { name: "alcohol_frequency", label: "Alcohol Frequency", type: "select", options: ["None", "Occasional", "Weekly", "Daily"] },
        { name: "alcohol_quantity", label: "Alcohol Quantity", type: "select", options: ["None", "30 Ml", "60 Ml", "90 Ml+", "180 Ml+"] },
      ],
    },
    {
      id: "medical_history",
      number: 5,
      title: "Medical and Systemic History",
      fields: [
        { name: "diabetes_mellitus", label: "Diabetes Mellitus", type: "yesno" },
        { name: "hypertension", label: "Hypertension", type: "yesno" },
        { name: "hiv_infection", label: "HIV Infection", type: "yesno" },
        { name: "tuberculosis", label: "Tuberculosis", type: "yesno" },
        { name: "bronchial_asthma", label: "Bronchial Asthma", type: "yesno" },
        { name: "previous_oral_diseases", label: "Previous Oral Diseases", type: "select", options: ["None", "Periodontitis", "Leukoplakia", "OSMF", "Keratosis"] },
        { name: "other_systemic_diseases", label: "Other Systemic Diseases", type: "text" },
      ],
    },
    {
      id: "symptoms",
      number: 6,
      title: "Clinical Symptoms",
      fields: [
        { name: "pain_presence", label: "Pain Presence", type: "yesno" },
        { name: "swelling", label: "Swelling", type: "yesno", required: true },
        { name: "burning_sensation", label: "Burning Sensation", type: "yesno" },
        { name: "bleeding_gums", label: "Bleeding Gums", type: "yesno" },
        { name: "ulcer_less_than_2_weeks", label: "Ulcer (< 2 Weeks)", type: "yesno" },
        { name: "ulcer_greater_than_2_weeks", label: "Ulcer (> 2 Weeks)", type: "yesno" },
        { name: "halitosis", label: "Halitosis", type: "yesno" },
        { name: "loss_of_appetite", label: "Loss of Appetite", type: "yesno" },
        { name: "weight_loss", label: "Weight Loss", type: "yesno" },
      ],
    },
    {
      id: "lesion",
      number: 7,
      title: "Oral Lesion Examination",
      fields: [
        { name: "lesion_location", label: "Lesion Location", type: "select", options: ["None", "Hard Palate", "Right Buccal Mucosa", "Left Buccal Mucosa", "Tongue", "Floor of Mouth", "Upper Lip", "Lower Lip", "Gingiva", "Retromolar Area", "Soft Palate"] },
        { name: "lesion_position_coords", label: "Lesion Position Coordinates", type: "text", maxLength: 100 },
        { name: "lesion_color", label: "Lesion Color", type: "select", options: ["None", "White", "Red-White", "Red", "Pigmented", "Normal"] },
        { name: "lesion_shape", label: "Lesion Shape", type: "select", options: ["None", "Irregular", "Ill-defined", "Oval", "Regular"] },
        { name: "lesion_surface_characteristics", label: "Lesion Surface Characteristics", type: "select", options: ["None", "Rough", "Ulcerated", "Smooth", "Nodular"] },
        { name: "lesion_texture", label: "Lesion Texture", type: "select", options: ["None", "Firm", "Soft", "Indurated"] },
        { name: "lesion_length_mm", label: "Lesion Length (mm)", type: "number", step: "0.01", min: 0, max: 999.99 },
        { name: "lesion_width_mm", label: "Lesion Width (mm)", type: "number", step: "0.01", min: 0, max: 999.99 },
        { name: "lesion_maximum_diameter_mm", label: "Lesion Maximum Diameter (mm)", type: "number", step: "0.01", min: 0, max: 999.99 },
        { name: "lesion_extension", label: "Lesion Extension", type: "select", options: ["None", "Localized", "Regional", "Extensive"] },
      ],
    },
    {
      id: "dental",
      number: 8,
      title: "Dental Examination",
      fields: [
        { name: "affected_teeth", label: "Affected Teeth (FDI, space-separated)", type: "text" },
        { name: "mobility_of_associated_teeth", label: "Mobility of Associated Teeth", type: "yesno" },
      ],
    },
    {
      id: "mouth_opening",
      number: 9,
      title: "Mouth Opening Assessment",
      fields: [
        { name: "inter_incisal_distance_mm", label: "Inter-Incisal Distance (mm)", type: "number", integer: true, min: 0 },
        { name: "mouth_opening_assessment", label: "Mouth Opening Assessment", type: "select", options: ["Normal", "Mildly Restricted", "Moderately Restricted", "Severely Restricted"] },
      ],
    },
    {
      id: "lymph_nodes",
      number: 10,
      title: "Regional Lymph Node Examination",
      fields: [
        { name: "regional_lymph_node_palpability", label: "Regional Lymph Node Palpability", type: "yesno" },
        { name: "lymph_node_involvement", label: "Lymph Node Involvement", type: "select", options: ["None", "Submental", "Submandibular", "Cervical", "Multiple"] },
        { name: "lymph_node_laterality", label: "Lymph Node Laterality", type: "select", options: ["None", "Unilateral", "Bilateral"] },
        { name: "regional_lymph_node_number", label: "Regional Lymph Node Number", type: "number", integer: true, min: 0 },
        { name: "regional_lymph_node_consistency", label: "Regional Lymph Node Consistency", type: "select", options: ["None", "Soft", "Firm", "Hard"] },
        { name: "regional_lymph_node_mobility", label: "Regional Lymph Node Mobility", type: "select", options: ["None", "Mobile", "Fixed"] },
        { name: "regional_lymph_node_size_mm", label: "Regional Lymph Node Size (mm)", type: "number", integer: true, min: 0 },
        { name: "regional_lymph_node_shape", label: "Regional Lymph Node Shape", type: "select", options: ["None", "Oval", "Round"] },
        { name: "regional_lymph_node_tenderness", label: "Regional Lymph Node Tenderness", type: "select", options: ["None", "No", "Yes"] },
      ],
    },
    {
      id: "existing_stage",
      number: 11,
      title: "Existing Risk Level and OSMF Stage",
      fields: [
        { name: "risk_level", label: "Existing Risk Level", type: "select", options: ["LOW", "MODERATE", "HIGH"] },
        { name: "osmf_stage", label: "OSMF Stage", type: "text", maxLength: 100 },
      ],
    },
  ];

  const ALL_FIELD_SPECS = CLINICAL_SECTIONS.flatMap((s) => s.fields);

  let supabaseClient = null;
  let cachedPatients = [];
  let selectedPatientMeta = null;

  function cleanUrl(url) {
    return (url || "").trim().replace(/\/+$/, "");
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
    banner.className = `alert-banner ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
    banner.textContent = message;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initSupabaseClient(settings) {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase JS client failed to load from CDN.");
    }
    if (!settings.supabaseUrl || !settings.supabaseKey) {
      throw new Error("Supabase URL or Anon Key is missing in config.js.");
    }
    supabaseClient = window.supabase.createClient(settings.supabaseUrl, settings.supabaseKey);
    return supabaseClient;
  }

  function createFieldElement(spec) {
    const wrapper = document.createElement("label");
    wrapper.className = "field";
    wrapper.dataset.fieldWrapper = spec.name;

    const title = document.createElement("span");
    title.innerHTML = escapeHtml(spec.label) + (spec.required ? ' <span class="req-star" title="Required">*</span>' : "");
    wrapper.appendChild(title);

    let control;
    if (spec.type === "yesno" || spec.type === "select") {
      control = document.createElement("select");
      const emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = spec.required ? "-- Select --" : "-- Not specified (NULL) --";
      control.appendChild(emptyOpt);

      const opts = spec.type === "yesno" ? ["Yes", "No"] : spec.options;
      opts.forEach((optValue) => {
        const opt = document.createElement("option");
        opt.value = optValue;
        opt.textContent = optValue;
        control.appendChild(opt);
      });
    } else {
      control = document.createElement("input");
      control.type = spec.type === "number" ? "number" : "text";
      if (spec.min !== undefined) control.min = String(spec.min);
      if (spec.max !== undefined) control.max = String(spec.max);
      if (spec.step !== undefined) control.step = String(spec.step);
      else if (spec.integer) control.step = "1";
      if (spec.maxLength) control.maxLength = spec.maxLength;
      control.placeholder = spec.required ? "Required" : "NULL / Optional";
    }

    control.id = `form-${spec.name}`;
    control.name = spec.name;
    if (spec.required) control.required = true;

    control.addEventListener("input", () => clearFieldError(spec.name));
    control.addEventListener("change", () => clearFieldError(spec.name));

    wrapper.appendChild(control);

    const errSpan = document.createElement("span");
    errSpan.className = "field-error hidden";
    errSpan.id = `err-${spec.name}`;
    wrapper.appendChild(errSpan);

    return wrapper;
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
        <span class="section-title-wrap">
          <span class="section-num">${section.number}</span>
          <strong>${escapeHtml(section.title)}</strong>
        </span>
        <span class="hint">${section.fields.length} fields</span>
      `;
      toggle.addEventListener("click", () => {
        const collapsed = card.classList.toggle("collapsed");
        toggle.setAttribute("aria-expanded", String(!collapsed));
      });

      const body = document.createElement("div");
      body.className = "section-body";
      const grid = document.createElement("div");
      grid.className = "grid grid-3";

      section.fields.forEach((spec) => {
        grid.appendChild(createFieldElement(spec));
      });

      body.appendChild(grid);
      card.appendChild(toggle);
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  function setFieldError(fieldName, message) {
    const wrapper = document.querySelector(`[data-field-wrapper="${fieldName}"]`);
    const errEl = document.getElementById(`err-${fieldName}`);
    if (wrapper) wrapper.classList.add("invalid");
    if (errEl) {
      errEl.textContent = message;
      errEl.classList.remove("hidden");
    }
  }

  function clearFieldError(fieldName) {
    const wrapper = document.querySelector(`[data-field-wrapper="${fieldName}"]`);
    const errEl = document.getElementById(`err-${fieldName}`);
    if (wrapper) wrapper.classList.remove("invalid");
    if (errEl) {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }
  }

  function clearAllFieldErrors() {
    ALL_FIELD_SPECS.forEach((spec) => clearFieldError(spec.name));
  }

  function setSelectValuePreservingUnknown(selectEl, rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === "") {
      selectEl.value = "";
      return;
    }
    const strVal = String(rawVal);
    const matching = Array.from(selectEl.options).find(
      (opt) => opt.value.toLowerCase() === strVal.toLowerCase()
    );
    if (matching) {
      selectEl.value = matching.value;
    } else {
      const customOpt = document.createElement("option");
      customOpt.value = strVal;
      customOpt.textContent = `${strVal} (DB value)`;
      selectEl.appendChild(customOpt);
      selectEl.value = strVal;
    }
  }

  function populateFormFromRecord(record) {
    clearAllFieldErrors();
    ALL_FIELD_SPECS.forEach((spec) => {
      const el = document.getElementById(`form-${spec.name}`);
      if (!el) return;
      const val = record ? record[spec.name] : null;
      if (el.tagName === "SELECT") {
        setSelectValuePreservingUnknown(el, val);
      } else {
        el.value = val === null || val === undefined ? "" : String(val);
      }
    });

    const banner = document.getElementById("selected-patient-banner");
    if (record && (record.patient_name || record.patient_id || record.opd_number)) {
      selectedPatientMeta = {
        id: record.id ?? null,
        patient_id: record.patient_id || "",
        patient_name: record.patient_name || "",
        opd_number: record.opd_number || "",
        created_at: record.created_at || null,
      };
      document.getElementById("banner-patient-name").textContent = record.patient_name || "-";
      document.getElementById("banner-patient-id").textContent = record.patient_id || "-";
      document.getElementById("banner-opd-number").textContent = record.opd_number || "-";
      document.getElementById("banner-created-at").textContent = record.created_at
        ? new Date(record.created_at).toLocaleString()
        : "-";
      banner.classList.remove("hidden");
    } else {
      selectedPatientMeta = null;
      banner.classList.add("hidden");
    }
  }

  function readAndValidateForm() {
    clearAllFieldErrors();
    const values = {};
    let firstInvalidName = null;

    for (const spec of ALL_FIELD_SPECS) {
      const el = document.getElementById(`form-${spec.name}`);
      if (!el) continue;
      const raw = el.value.trim();

      if (raw === "") {
        if (spec.required) {
          setFieldError(spec.name, `${spec.label} is required.`);
          firstInvalidName = firstInvalidName || spec.name;
        }
        values[spec.name] = null;
        continue;
      }

      if (spec.type === "number") {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          setFieldError(spec.name, "Must be a valid number.");
          firstInvalidName = firstInvalidName || spec.name;
          continue;
        }
        if (spec.integer && !Number.isInteger(num)) {
          setFieldError(spec.name, "Must be a whole integer.");
          firstInvalidName = firstInvalidName || spec.name;
          continue;
        }
        if (spec.min !== undefined && num < spec.min) {
          setFieldError(spec.name, `Must be >= ${spec.min}.`);
          firstInvalidName = firstInvalidName || spec.name;
          continue;
        }
        if (spec.max !== undefined && num > spec.max) {
          setFieldError(spec.name, `Must be <= ${spec.max}.`);
          firstInvalidName = firstInvalidName || spec.name;
          continue;
        }
        values[spec.name] = num;
      } else {
        values[spec.name] = raw;
      }
    }

    if (firstInvalidName) {
      const invalidEl = document.getElementById(`form-${firstInvalidName}`);
      const sectionCard = invalidEl?.closest(".section-card");
      if (sectionCard && sectionCard.classList.contains("collapsed")) {
        sectionCard.classList.remove("collapsed");
        sectionCard.querySelector(".section-toggle")?.setAttribute("aria-expanded", "true");
      }
      invalidEl?.focus();
      throw new Error("Please fix the highlighted clinical validation errors before predicting.");
    }

    return values;
  }

  // Maps the complete database/form record into the exact 63 feature keys expected
  // by features.py / api_store.py for the deployed CatBoost model.
  function mapFormToCatBoostPayload(formValues) {
    const modelData = {};

    for (const key of MODEL_BASE_FIELDS) {
      modelData[key] = formValues[key] ?? null;
    }
    modelData.tooth_powder = formValues.tobacco_containing_tooth_powder ?? null;

    for (const key of MODEL_YESNO_FIELDS) {
      modelData[key] = formValues[key] ?? null;
    }
    for (const key of MODEL_CAT_NONE_FIELDS) {
      modelData[key] = formValues[key] ?? null;
    }
    for (const key of MODEL_NUM_ZERO_FIELDS) {
      modelData[key] = formValues[key] ?? null;
    }

    return {
      patient_id: formValues.patient_id,
      data: modelData,
    };
  }

  async function fetchPatientList(searchQuery = "") {
    const settings = loadSettings();
    const countBadge = document.getElementById("patient-count-badge");
    setStatusPill("supabase-pill", "Supabase", null, "Loading...");

    try {
      const client = initSupabaseClient(settings);
      let query = client
        .from(TABLE_NAME)
        .select("id, patient_id, patient_name, opd_number, created_at")
        .order("created_at", { ascending: false })
        .limit(200);

      const trimmed = searchQuery.trim();
      if (trimmed) {
        const safeTerm = trimmed.replace(/[%_,()]/g, "");
        if (safeTerm) {
          query = query.or(
            `patient_name.ilike.%${safeTerm}%,patient_id.ilike.%${safeTerm}%,opd_number.ilike.%${safeTerm}%`
          );
        }
      }

      const { data, error } = await query;
      if (error) throw error;

      cachedPatients = Array.isArray(data) ? data : [];
      countBadge.textContent = `${cachedPatients.length} patient${cachedPatients.length === 1 ? "" : "s"}`;
      setStatusPill("supabase-pill", "Supabase", true, "Connected");
      renderDropdownOptions(cachedPatients, trimmed);
    } catch (err) {
      const msg = err?.message || "Failed to connect to Supabase.";
      setStatusPill("supabase-pill", "Supabase", false, "Error");
      countBadge.textContent = "Unavailable";
      showGlobalAlert(
        `Supabase patient fetch failed (${msg}). Verify SUPABASE_URL, SUPABASE_ANON_KEY, and RLS SELECT policy in Connections.`,
        "error"
      );
      renderDropdownOptions([], searchQuery, msg);
    }
  }

  async function loadFullPatientRecord(rowId) {
    const settings = loadSettings();
    showGlobalAlert("Loading full clinical profile from Supabase...", "info");
    try {
      const client = initSupabaseClient(settings);
      const { data, error } = await client
        .from(TABLE_NAME)
        .select("*")
        .eq("id", rowId)
        .single();

      if (error) throw error;
      if (!data) throw new Error("Patient record was not found.");

      populateFormFromRecord(data);
      showGlobalAlert(
        `Loaded clinical profile for ${data.patient_name} (${data.patient_id} / ${data.opd_number}). All fields are editable.`,
        "success"
      );
    } catch (err) {
      showGlobalAlert(`Unable to load patient record: ${err?.message || err}`, "error");
    }
  }

  function renderDropdownOptions(patients, filterText = "", errorMessage = "") {
    const listEl = document.getElementById("patient-dropdown-list");
    listEl.innerHTML = "";

    if (errorMessage) {
      listEl.innerHTML = `<div class="dropdown-empty">${escapeHtml(errorMessage)}</div>`;
      return;
    }

    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? patients.filter(
          (p) =>
            (p.patient_name || "").toLowerCase().includes(q) ||
            (p.patient_id || "").toLowerCase().includes(q) ||
            (p.opd_number || "").toLowerCase().includes(q)
        )
      : patients;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="dropdown-empty">No matching patients found in <code>${TABLE_NAME}</code>.</div>`;
      return;
    }

    filtered.forEach((patient) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "dropdown-item";
      item.setAttribute("role", "option");
      if (selectedPatientMeta && selectedPatientMeta.id === patient.id) {
        item.classList.add("selected");
      }
      const createdStr = patient.created_at ? new Date(patient.created_at).toLocaleDateString() : "";
      item.innerHTML = `
        <div>
          <div><strong>${escapeHtml(patient.patient_name || "Unnamed Patient")}</strong></div>
          <div class="dropdown-item-sub">ID: ${escapeHtml(patient.patient_id || "-")} · OPD: ${escapeHtml(patient.opd_number || "-")}</div>
        </div>
        <span class="dropdown-item-sub">${escapeHtml(createdStr)}</span>
      `;
      item.addEventListener("click", () => {
        document.getElementById("patient-search-input").value = `${patient.patient_name} (${patient.patient_id} · ${patient.opd_number})`;
        closeDropdown();
        loadFullPatientRecord(patient.id);
      });
      listEl.appendChild(item);
    });
  }

  function openDropdown() {
    const listEl = document.getElementById("patient-dropdown-list");
    const inputEl = document.getElementById("patient-search-input");
    listEl.classList.remove("hidden");
    inputEl.setAttribute("aria-expanded", "true");
  }

  function closeDropdown() {
    const listEl = document.getElementById("patient-dropdown-list");
    const inputEl = document.getElementById("patient-search-input");
    listEl.classList.add("hidden");
    inputEl.setAttribute("aria-expanded", "false");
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

      if (!res.ok) {
        throw new Error(data?.error || `API 2 failed with HTTP ${res.status}`);
      }
      if (data.request_id !== requestId) {
        throw new Error("API 2 returned a mismatched request ID.");
      }
      return data;
    }

    throw new Error("Timed out waiting for API 2 to return the generated prediction.");
  }

  // Exact probability extraction & classification thresholds required by specification:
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
          "The CatBoost model estimated a risk probability in the 0%–30% range based on the submitted demographic, habit, symptom, and lesion profile. Routine clinical follow-up and preventive counseling remain advisable.",
      };
    }
    if (clamped <= 60) {
      return {
        probabilityPercent: clamped,
        categoryKey: "MODERATE",
        classification: "MODERATE RISK",
        explanation:
          "The CatBoost model estimated an intermediate risk probability (>30%–60%) driven by the patient's clinical risk factors. Closer oral examination, risk-habit cessation counseling, and targeted specialist review are recommended.",
      };
    }
    return {
      probabilityPercent: clamped,
      categoryKey: "HIGH",
      classification: "HIGH RISK",
      explanation:
        "The CatBoost model estimated an elevated risk probability (>60%–100%) reflecting strong risk patterns in the clinical profile. Prompt specialist oral oncology evaluation and biopsy/histopathology are strongly indicated.",
    };
  }

  function openResultModal(formValues, apiOutput) {
    const classified = classifyProbability(apiOutput);

    document.getElementById("modal-patient-name").textContent = formValues.patient_name || "-";
    document.getElementById("modal-patient-id").textContent = formValues.patient_id || "-";
    document.getElementById("modal-opd-number").textContent = formValues.opd_number || "-";

    document.getElementById("modal-score-percent").textContent = `${classified.probabilityPercent.toFixed(2)}%`;

    const riskBox = document.getElementById("modal-risk-box");
    riskBox.className = `modal-risk-box risk-${classified.categoryKey}`;

    const badge = document.getElementById("modal-risk-badge");
    badge.textContent = classified.classification;
    badge.className = `modal-category-badge risk-${classified.categoryKey}`;

    const meter = document.getElementById("modal-meter-fill");
    meter.style.width = `${classified.probabilityPercent.toFixed(2)}%`;
    meter.style.background =
      classified.categoryKey === "HIGH"
        ? "#dc2626"
        : classified.categoryKey === "MODERATE"
        ? "#d97706"
        : "#15803d";

    document.getElementById("modal-explanation").textContent = classified.explanation;
    document.getElementById("modal-request-id").textContent = apiOutput.request_id || "-";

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

  async function handlePredictSubmit(event) {
    event.preventDefault();
    const predictBtn = document.getElementById("predict-btn");
    const spinner = document.getElementById("predict-spinner");
    const btnLabel = document.getElementById("predict-btn-label");
    const statusText = document.getElementById("submit-status-text");

    let formValues;
    try {
      formValues = readAndValidateForm();
    } catch (validationErr) {
      showGlobalAlert(validationErr.message, "error");
      return;
    }

    const settings = loadSettings();
    const requestId = generateRequestId();
    const mappedPayload = {
      request_id: requestId,
      ...mapFormToCatBoostPayload(formValues),
    };

    predictBtn.disabled = true;
    spinner.classList.remove("hidden");
    btnLabel.textContent = "Predicting...";
    showGlobalAlert("", "info");

    try {
      statusText.textContent = "Step 1/2: Submitting mapped clinical features to CatBoost API 1...";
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

      const api2Result = await pollPredictionFromApi2(settings.outputApiUrl, returnedReqId, settings);
      statusText.textContent = "Prediction completed successfully.";
      openResultModal(formValues, api2Result);
    } catch (err) {
      const message = err?.message || "Prediction workflow failed.";
      statusText.textContent = `Prediction failed: ${message}`;
      showGlobalAlert(`Prediction error: ${message}`, "error");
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
  }

  function readSettingsFields() {
    return {
      supabaseUrl: cleanUrl(document.getElementById("cfg-supabase-url").value),
      supabaseKey: document.getElementById("cfg-supabase-key").value.trim(),
      inputApiUrl: cleanUrl(document.getElementById("cfg-input-url").value),
      outputApiUrl: cleanUrl(document.getElementById("cfg-output-url").value),
      apiKey: document.getElementById("cfg-api-key").value.trim(),
    };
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
      await Promise.all([fetchPatientList(), checkApiHealth()]);
    });

    document.getElementById("save-settings-btn").addEventListener("click", async () => {
      saveSettings(readSettingsFields());
      settingsPanel.classList.add("hidden");
      showGlobalAlert("", "info");
      await Promise.all([fetchPatientList(), checkApiHealth()]);
    });

    const searchInput = document.getElementById("patient-search-input");
    let searchTimer = null;

    searchInput.addEventListener("focus", () => {
      renderDropdownOptions(cachedPatients, searchInput.value);
      openDropdown();
    });

    searchInput.addEventListener("input", () => {
      renderDropdownOptions(cachedPatients, searchInput.value);
      openDropdown();
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        fetchPatientList(searchInput.value);
      }, 300);
    });

    document.getElementById("toggle-dropdown-btn").addEventListener("click", () => {
      const menu = document.getElementById("patient-dropdown-list");
      if (menu.classList.contains("hidden")) {
        renderDropdownOptions(cachedPatients, searchInput.value);
        openDropdown();
        searchInput.focus();
      } else {
        closeDropdown();
      }
    });

    document.addEventListener("click", (evt) => {
      const combobox = document.getElementById("patient-combobox");
      if (combobox && !combobox.contains(evt.target)) {
        closeDropdown();
      }
    });

    document.getElementById("reload-patients-btn").addEventListener("click", () => {
      showGlobalAlert("", "info");
      fetchPatientList(searchInput.value);
    });

    document.getElementById("clear-form-btn").addEventListener("click", () => {
      searchInput.value = "";
      populateFormFromRecord(null);
      showGlobalAlert("Form cleared. Select a patient or enter clinical details manually.", "info");
    });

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
      document.getElementById("patient-search-input").value = "";
      populateFormFromRecord(null);
      document.getElementById("patient-search-input").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("result-modal").addEventListener("click", (evt) => {
      if (evt.target.id === "result-modal") closeResultModal();
    });

    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape") {
        closeDropdown();
        closeResultModal();
      }
    });
  }

  // Expose pure helpers for automated testing while keeping module encapsulated
  window.OSCCClinicalPrediction = {
    classifyProbability,
    mapFormToCatBoostPayload,
    CLINICAL_SECTIONS,
  };

  renderClinicalSections();
  populateSettingsFields();
  wireEvents();
  fetchPatientList();
  checkApiHealth();
})();
