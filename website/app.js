(() => {
  const STORAGE_KEY = "oscc_api_settings_v1";
  const TAB_ORDER = ["demographics", "habits", "history", "lesion", "lymph"];

  const DEMOGRAPHICS_FIELDS = [
    { name: "patient_id", label: "Patient ID (optional)", type: "text", default: "" },
    { name: "age", label: "Age", type: "number", min: 1, max: 120, step: 1, default: 45 },
    { name: "sex", label: "Sex", type: "select", options: ["Male", "Female", "Other"], default: "Male" },
    { name: "marital_status", label: "Marital Status", type: "select", options: ["Married", "Single", "Unmarried", "Widowed", "Divorced"], default: "Married" },
    { name: "occupation", label: "Occupation", type: "text", default: "Farmer" },
    { name: "residence", label: "Residence", type: "text", default: "Rural" },
    { name: "patient_location", label: "Location", type: "text", default: "Amravati" },
  ];

  const HABITS_YESNO = [
    "smoking", "cigarette_smoking", "bidi_smoking", "reverse_smoking", "electronic_cigarette",
    "any_chewing_habits", "tobacco_chewing", "gutkha", "khaini", "snuff", "mawa",
    "betel_nut_chewing", "betel_quid_consumption", "alcohol",
  ];

  const HABITS_EXTRA = [
    { name: "tooth_powder", label: "Tobacco Tooth Powder", type: "select", options: ["No", "Yes", "Danth Manjan"], default: "No" },
    { name: "smoking_duration_years", label: "Smoking Duration (yrs)", type: "number", min: 0, max: 80, step: 1, default: 0 },
    { name: "smoking_frequency_per_day", label: "Smokes / Day", type: "number", min: 0, max: 100, step: 1, default: 0 },
    { name: "alcohol_duration_years", label: "Alcohol Duration (yrs)", type: "number", min: 0, max: 80, step: 1, default: 0 },
    { name: "alcohol_frequency", label: "Alcohol Frequency", type: "select", options: ["None", "Occasional", "Weekly", "Daily"], default: "None" },
    { name: "alcohol_quantity", label: "Alcohol Quantity", type: "select", options: ["None", "30 Ml", "60 Ml", "90 Ml+", "180 Ml+"], default: "None" },
  ];

  const HISTORY_YESNO = [
    "diabetes_mellitus", "hypertension", "hiv_infection", "tuberculosis", "bronchial_asthma",
    "pain_presence", "swelling", "burning_sensation", "bleeding_gums",
    "ulcer_less_than_2_weeks", "ulcer_greater_than_2_weeks", "halitosis",
    "mobility_of_associated_teeth", "loss_of_appetite", "weight_loss",
  ];

  const HISTORY_EXTRA = [
    { name: "previous_oral_diseases", label: "Previous Oral Disease", type: "select", options: ["None", "Periodontitis", "Leukoplakia", "OSMF", "Keratosis"], default: "None" },
    { name: "other_systemic_diseases", label: "Other Systemic Disease", type: "select", options: ["None", "Thyroid Disorder", "Gastritis", "Anemia", "Arthritis"], default: "None" },
  ];

  const LESION_FIELDS = [
    { name: "lesion_location", label: "Lesion Location", type: "select", options: ["None", "Hard Palate", "Right Buccal Mucosa", "Left Buccal Mucosa", "Tongue", "Floor of Mouth", "Upper Lip", "Lower Lip", "Gingiva", "Retromolar Area", "Soft Palate"], default: "None" },
    { name: "lesion_color", label: "Lesion Colour", type: "select", options: ["None", "White", "Red-White", "Red", "Pigmented", "Normal"], default: "None" },
    { name: "lesion_shape", label: "Lesion Shape", type: "select", options: ["None", "Irregular", "Ill-defined", "Oval", "Regular"], default: "None" },
    { name: "lesion_surface_characteristics", label: "Lesion Surface", type: "select", options: ["None", "Rough", "Ulcerated", "Smooth", "Nodular"], default: "None" },
    { name: "lesion_texture", label: "Lesion Texture", type: "select", options: ["None", "Firm", "Soft", "Indurated"], default: "None" },
    { name: "lesion_extension", label: "Lesion Extension", type: "select", options: ["None", "Localized", "Regional", "Extensive"], default: "None" },
    { name: "lesion_length_mm", label: "Length (mm)", type: "number", min: 0, max: 100, step: 0.1, default: 0 },
    { name: "lesion_width_mm", label: "Width (mm)", type: "number", min: 0, max: 100, step: 0.1, default: 0 },
    { name: "lesion_maximum_diameter_mm", label: "Max Diameter (mm)", type: "number", min: 0, max: 100, step: 0.1, default: 0 },
    { name: "affected_teeth", label: "Affected Teeth (FDI, space-separated)", type: "text", default: "" },
  ];

  const LYMPH_FIELDS = [
    { name: "inter_incisal_distance_mm", label: "Inter-incisal Distance (mm)", type: "number", min: 0, max: 70, step: 1, default: 40 },
    { name: "regional_lymph_node_palpability", label: "Lymph Nodes Palpable", type: "select", options: ["No", "Yes"], default: "No" },
    { name: "lymph_node_involvement", label: "Involvement", type: "select", options: ["None", "Submental", "Submandibular", "Cervical", "Multiple"], default: "None" },
    { name: "lymph_node_laterality", label: "Laterality", type: "select", options: ["None", "Unilateral", "Bilateral"], default: "None" },
    { name: "regional_lymph_node_number", label: "Node Number", type: "number", min: 0, max: 20, step: 1, default: 0 },
    { name: "regional_lymph_node_size_mm", label: "Node Size (mm)", type: "number", min: 0, max: 80, step: 0.5, default: 0 },
    { name: "regional_lymph_node_consistency", label: "Node Consistency", type: "select", options: ["None", "Soft", "Firm", "Hard"], default: "None" },
    { name: "regional_lymph_node_mobility", label: "Node Mobility", type: "select", options: ["None", "Mobile", "Fixed"], default: "None" },
    { name: "regional_lymph_node_shape", label: "Node Shape", type: "select", options: ["None", "Oval", "Round"], default: "None" },
    { name: "regional_lymph_node_tenderness", label: "Node Tenderness", type: "select", options: ["None", "No", "Yes"], default: "None" },
  ];

  const ALL_SPECS = [
    ...DEMOGRAPHICS_FIELDS,
    ...HABITS_YESNO.map((name) => ({ name, label: titleize(name), type: "select", options: ["No", "Yes"], default: "No" })),
    ...HABITS_EXTRA,
    ...HISTORY_YESNO.map((name) => ({ name, label: titleize(name), type: "select", options: ["No", "Yes"], default: "No" })),
    ...HISTORY_EXTRA,
    ...LESION_FIELDS,
    ...LYMPH_FIELDS,
  ];

  function titleize(key) {
    return key.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function cleanUrl(url) {
    return (url || "").trim().replace(/\/+$/, "");
  }

  function getDefaultConfig() {
    const cfg = window.OSCC_CONFIG || {};
    return {
      inputApiUrl: cleanUrl(cfg.INPUT_API_URL || "http://localhost:8001"),
      outputApiUrl: cleanUrl(cfg.OUTPUT_API_URL || "http://localhost:8002"),
      apiKey: "",
    };
  }

  function loadSettings() {
    const defaults = getDefaultConfig();
    const params = new URLSearchParams(window.location.search);
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      saved = {};
    }
    return {
      inputApiUrl: cleanUrl(params.get("inputApi") || saved.inputApiUrl || defaults.inputApiUrl),
      outputApiUrl: cleanUrl(params.get("outputApi") || saved.outputApiUrl || defaults.outputApiUrl),
      apiKey: (saved.apiKey || defaults.apiKey || "").trim(),
    };
  }

  function saveSettings(settings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function buildHeaders(settings, withJson = false) {
    const headers = {};
    if (withJson) headers["Content-Type"] = "application/json";
    if (settings.apiKey) headers["X-API-Key"] = settings.apiKey;
    return headers;
  }

  function createFieldEl(spec) {
    const label = document.createElement("label");
    label.className = "field";

    const span = document.createElement("span");
    span.textContent = spec.label;
    label.appendChild(span);

    let input;
    if (spec.type === "select") {
      input = document.createElement("select");
      spec.options.forEach((optVal) => {
        const opt = document.createElement("option");
        opt.value = optVal;
        opt.textContent = optVal;
        input.appendChild(opt);
      });
    } else {
      input = document.createElement("input");
      input.type = spec.type;
      if (spec.min !== undefined) input.min = String(spec.min);
      if (spec.max !== undefined) input.max = String(spec.max);
      if (spec.step !== undefined) input.step = String(spec.step);
    }
    input.name = spec.name;
    input.id = `field-${spec.name}`;
    input.value = String(spec.default ?? "");
    label.appendChild(input);
    return label;
  }

  function mountFields(containerId, specs) {
    const container = document.getElementById(containerId);
    specs.forEach((spec) => container.appendChild(createFieldEl(spec)));
  }

  function renderForm() {
    mountFields("fields-demographics", DEMOGRAPHICS_FIELDS);
    mountFields(
      "fields-habits-yn",
      HABITS_YESNO.map((name) => ({ name, label: titleize(name), type: "select", options: ["No", "Yes"], default: "No" }))
    );
    mountFields("fields-habits-extra", HABITS_EXTRA);
    mountFields(
      "fields-history-yn",
      HISTORY_YESNO.map((name) => ({ name, label: titleize(name), type: "select", options: ["No", "Yes"], default: "No" }))
    );
    mountFields("fields-history-extra", HISTORY_EXTRA);
    mountFields("fields-lesion", LESION_FIELDS);
    mountFields("fields-lymph", LYMPH_FIELDS);

    const lenEl = document.getElementById("field-lesion_length_mm");
    const widEl = document.getElementById("field-lesion_width_mm");
    const maxEl = document.getElementById("field-lesion_maximum_diameter_mm");
    const syncMax = () => {
      const l = parseFloat(lenEl.value) || 0;
      const w = parseFloat(widEl.value) || 0;
      maxEl.value = String(Math.max(l, w));
    };
    lenEl.addEventListener("input", syncMax);
    widEl.addEventListener("input", syncMax);
  }

  function setFormValues(overrides = {}) {
    ALL_SPECS.forEach((spec) => {
      const el = document.getElementById(`field-${spec.name}`);
      if (!el) return;
      const val = Object.prototype.hasOwnProperty.call(overrides, spec.name)
        ? overrides[spec.name]
        : spec.default;
      el.value = String(val ?? "");
    });
  }

  function collectPayload() {
    const record = {};
    let patientId = "";
    ALL_SPECS.forEach((spec) => {
      const el = document.getElementById(`field-${spec.name}`);
      if (!el) return;
      if (spec.name === "patient_id") {
        patientId = el.value.trim();
        return;
      }
      if (spec.type === "number") {
        const parsed = parseFloat(el.value);
        record[spec.name] = Number.isFinite(parsed) ? parsed : spec.default;
      } else {
        record[spec.name] = el.value;
      }
    });
    const payload = { data: record };
    if (patientId) payload.patient_id = patientId;
    return payload;
  }

  let currentTabIdx = 0;
  function switchTab(idx) {
    currentTabIdx = Math.max(0, Math.min(TAB_ORDER.length - 1, idx));
    const activeName = TAB_ORDER[currentTabIdx];
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === activeName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.panel === activeName);
    });
    document.getElementById("prev-tab-btn").disabled = currentTabIdx === 0;
    document.getElementById("next-tab-btn").disabled = currentTabIdx === TAB_ORDER.length - 1;
  }

  function setStatusPill(elId, label, ok, detail) {
    const el = document.getElementById(elId);
    el.classList.remove("ok", "err");
    if (ok === true) el.classList.add("ok");
    if (ok === false) el.classList.add("err");
    el.innerHTML = `<span class="dot"></span> ${label}: <strong>${detail}</strong>`;
  }

  function setFlowBanner(text, isError = false) {
    const el = document.getElementById("flow-banner");
    if (!text) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.classList.remove("hidden", "error");
    if (isError) el.classList.add("error");
    el.textContent = text;
  }

  function renderResult(result) {
    document.getElementById("result-empty").classList.add("hidden");
    document.getElementById("result-body").classList.remove("hidden");

    const pct = Number(result.score_percent ?? (result.score || 0) * 100);
    const band = String(result.band || "LOW").toUpperCase();

    document.getElementById("score-value").textContent = `${pct.toFixed(1)}%`;
    const bandPill = document.getElementById("band-pill");
    bandPill.textContent = band;
    bandPill.className = `band-pill band-${band}`;

    const fill = document.getElementById("progress-fill");
    fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    fill.style.background =
      band === "HIGH" ? "#dc2626" : band === "MODERATE" ? "#d97706" : "#16a34a";

    const reqBadge = document.getElementById("request-badge");
    reqBadge.textContent = band;
    reqBadge.className = `badge band-${band}`;

    const driversList = document.getElementById("drivers-list");
    driversList.innerHTML = "";
    const drivers = result.top_drivers || [];
    const maxImpact = Math.max(1, ...drivers.map((d) => Math.abs(Number(d.impact_points) || 0)));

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

    document.getElementById("meta-request-id").textContent = result.request_id || "-";
    document.getElementById("meta-timestamp").textContent = result.created_at
      ? new Date(result.created_at).toLocaleString()
      : "-";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function checkHealth() {
    const settings = loadSettings();
    setStatusPill("input-api-pill", "Input API", null, "Checking...");
    setStatusPill("output-api-pill", "Output API", null, "Checking...");

    const probe = async (url, pillId, label) => {
      try {
        const res = await fetch(`${url}/health`, { headers: buildHeaders(settings) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStatusPill(pillId, label, true, "Online");
        return true;
      } catch (err) {
        setStatusPill(pillId, label, false, "Offline / Sleeping");
        return false;
      }
    };

    const [, outOk] = await Promise.all([
      probe(settings.inputApiUrl, "input-api-pill", "Input API"),
      probe(settings.outputApiUrl, "output-api-pill", "Output API"),
    ]);
    if (outOk) {
      await loadHistory();
    }
  }

  async function loadHistory() {
    const settings = loadSettings();
    const listEl = document.getElementById("history-list");
    try {
      const res = await fetch(`${settings.outputApiUrl}/api/outputs?limit=10`, {
        headers: buildHeaders(settings),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = data.results || [];
      if (!items.length) {
        listEl.innerHTML = `<p class="hint">No predictions stored yet.</p>`;
        return;
      }
      listEl.innerHTML = "";
      items.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "history-item";
        const pct = Number(item.score_percent ?? (item.score || 0) * 100).toFixed(1);
        const band = String(item.band || "LOW").toUpperCase();
        const who = item.patient_id ? `${escapeHtml(item.patient_id)} · ` : "";
        const when = item.created_at ? new Date(item.created_at).toLocaleTimeString() : "";
        btn.innerHTML = `
          <div>
            <div><strong>${pct}%</strong> <span class="badge band-${band}">${band}</span></div>
            <div class="history-meta">${who}${escapeHtml((item.request_id || "").slice(0, 12))} · ${when}</div>
          </div>
          <span class="hint">View</span>
        `;
        btn.addEventListener("click", () => fetchOutputById(item.request_id));
        listEl.appendChild(btn);
      });
    } catch {
      listEl.innerHTML = `<p class="hint">Could not load recent predictions from Output API.</p>`;
    }
  }

  async function fetchOutputById(requestId) {
    const settings = loadSettings();
    setFlowBanner(`Fetching prediction ${requestId} from Output API...`);
    try {
      const res = await fetch(`${settings.outputApiUrl}/api/output/${encodeURIComponent(requestId)}`, {
        headers: buildHeaders(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      renderResult(data);
      setFlowBanner("");
    } catch (err) {
      setFlowBanner(`Failed to fetch from Output API: ${err.message}`, true);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const settings = loadSettings();
    const submitBtn = document.getElementById("submit-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Scoring...";

    try {
      setFlowBanner("Step 1/2: Sending patient data to Input API...");
      const payload = collectPayload();
      const inputRes = await fetch(`${settings.inputApiUrl}/api/input`, {
        method: "POST",
        headers: buildHeaders(settings, true),
        body: JSON.stringify(payload),
      });
      const submitted = await inputRes.json();
      if (!inputRes.ok) {
        throw new Error(submitted.error || `Input API error (HTTP ${inputRes.status})`);
      }

      setFlowBanner(`Step 2/2: Retrieving model output (${submitted.request_id}) from Output API...`);
      const outputUrl = `${settings.outputApiUrl}/api/output/${encodeURIComponent(submitted.request_id)}`;
      const outputRes = await fetch(outputUrl, { headers: buildHeaders(settings) });
      const result = await outputRes.json();
      if (!outputRes.ok) {
        throw new Error(result.error || `Output API error (HTTP ${outputRes.status})`);
      }

      renderResult(result);
      setFlowBanner("");
      await loadHistory();
    } catch (err) {
      setFlowBanner(`Error: ${err.message}`, true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Calculate Risk Score";
    }
  }

  function wireUi() {
    const settingsPanel = document.getElementById("settings-panel");
    const populateSettingsInputs = () => {
      const s = loadSettings();
      document.getElementById("cfg-input-url").value = s.inputApiUrl;
      document.getElementById("cfg-output-url").value = s.outputApiUrl;
      document.getElementById("cfg-api-key").value = s.apiKey;
    };
    populateSettingsInputs();

    document.getElementById("toggle-settings-btn").addEventListener("click", () => {
      settingsPanel.classList.toggle("hidden");
    });

    document.getElementById("reset-urls-btn").addEventListener("click", () => {
      const defaults = getDefaultConfig();
      document.getElementById("cfg-input-url").value = defaults.inputApiUrl;
      document.getElementById("cfg-output-url").value = defaults.outputApiUrl;
    });

    document.getElementById("local-urls-btn").addEventListener("click", () => {
      document.getElementById("cfg-input-url").value = "http://localhost:8001";
      document.getElementById("cfg-output-url").value = "http://localhost:8002";
    });

    document.getElementById("save-settings-btn").addEventListener("click", () => {
      saveSettings({
        inputApiUrl: cleanUrl(document.getElementById("cfg-input-url").value),
        outputApiUrl: cleanUrl(document.getElementById("cfg-output-url").value),
        apiKey: document.getElementById("cfg-api-key").value.trim(),
      });
      settingsPanel.classList.add("hidden");
      checkHealth();
    });

    document.getElementById("check-health-btn").addEventListener("click", () => {
      saveSettings({
        inputApiUrl: cleanUrl(document.getElementById("cfg-input-url").value),
        outputApiUrl: cleanUrl(document.getElementById("cfg-output-url").value),
        apiKey: document.getElementById("cfg-api-key").value.trim(),
      });
      checkHealth();
    });

    document.querySelectorAll(".tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => switchTab(TAB_ORDER.indexOf(tabBtn.dataset.tab)));
    });
    document.getElementById("prev-tab-btn").addEventListener("click", () => switchTab(currentTabIdx - 1));
    document.getElementById("next-tab-btn").addEventListener("click", () => switchTab(currentTabIdx + 1));

    document.getElementById("sample-low-btn").addEventListener("click", () => {
      setFormValues({
        patient_id: "DEMO-LOW-01",
        age: 29,
        sex: "Female",
        occupation: "Teacher",
        residence: "Urban",
        patient_location: "Pune",
        inter_incisal_distance_mm: 46,
      });
    });

    document.getElementById("sample-high-btn").addEventListener("click", () => {
      setFormValues({
        patient_id: "DEMO-HIGH-01",
        age: 62,
        sex: "Male",
        occupation: "Farmer",
        residence: "Rural",
        patient_location: "Nagpur",
        smoking: "Yes",
        cigarette_smoking: "Yes",
        smoking_duration_years: 28,
        smoking_frequency_per_day: 16,
        any_chewing_habits: "Yes",
        tobacco_chewing: "Yes",
        gutkha: "Yes",
        alcohol: "Yes",
        alcohol_duration_years: 15,
        alcohol_frequency: "Daily",
        alcohol_quantity: "90 Ml+",
        pain_presence: "Yes",
        swelling: "Yes",
        ulcer_greater_than_2_weeks: "Yes",
        previous_oral_diseases: "Leukoplakia",
        lesion_location: "Tongue",
        lesion_color: "Red-White",
        lesion_shape: "Irregular",
        lesion_surface_characteristics: "Ulcerated",
        lesion_texture: "Indurated",
        lesion_extension: "Regional",
        lesion_length_mm: 28,
        lesion_width_mm: 18,
        lesion_maximum_diameter_mm: 28,
        inter_incisal_distance_mm: 24,
        regional_lymph_node_palpability: "Yes",
        lymph_node_involvement: "Submandibular",
        lymph_node_laterality: "Unilateral",
        regional_lymph_node_number: 2,
        regional_lymph_node_size_mm: 16,
        regional_lymph_node_consistency: "Hard",
        regional_lymph_node_mobility: "Fixed",
        regional_lymph_node_shape: "Round",
        regional_lymph_node_tenderness: "Yes",
      });
    });

    document.getElementById("reset-form-btn").addEventListener("click", () => setFormValues());
    document.getElementById("refresh-history-btn").addEventListener("click", loadHistory);
    document.getElementById("assessment-form").addEventListener("submit", handleSubmit);
  }

  renderForm();
  switchTab(0);
  wireUi();
  checkHealth();
})();
