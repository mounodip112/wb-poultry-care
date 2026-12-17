import React, { useEffect, useMemo, useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

interface Farm {
  id: number | string;
  farm_name: string;
}

interface Batch {
  id: number | string;
  batch_name: string;
  bird_count?: number;
  placement_date?: string;
}

interface MonitoringRecord {
  id: number;
  farmName: string;
  batchName: string;
  zoneName: string;
  date: string;
  ageDays: number | string;
  temperature: string;
  humidity: string;
  ammonia: string;
  carbonDioxide: string;
  methane: string;
  deadBirds: string;
  weight: string;
  zoneScore: number | null;
  zoneCondition: string;
  notes: string;
}

type FormState = {
  date: string;
  placementDate: string;
  zoneName: string;
  temperature: string;
  targetTemperature: string;
  humidity: string;
  ammonia: string;
  carbonDioxide: string;
  methane: string;
  deadBirds: string;
  weight: string;
  expectedWeight: string;
  notes: string;
};

const initialForm: FormState = {
  date: new Date().toISOString().slice(0, 10),
  placementDate: "",
  zoneName: "",
  temperature: "",
  targetTemperature: "",
  humidity: "",
  ammonia: "",
  carbonDioxide: "",
  methane: "",
  deadBirds: "0",
  weight: "",
  expectedWeight: "",
  notes: "",
};

function daysBetween(placementDate: string, reportDate: string) {
  if (!placementDate || !reportDate) return null;
  const start = new Date(`${placementDate}T00:00:00`);
  const end = new Date(`${reportDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return Math.floor((end.getTime() - start.getTime()) / 86400000);
}

function scoreTemperature(value: number, target: number) {
  const deviation = Math.abs(value - target);
  if (deviation <= 1) return 100;
  if (deviation <= 2) return 80;
  if (deviation <= 3) return 60;
  if (deviation <= 4) return 30;
  return 0;
}

function scoreAmmonia(value: number) {
  if (value <= 10) return 100;
  if (value <= 15) return 80;
  if (value <= 20) return 60;
  if (value <= 25) return 30;
  return 0;
}

function scoreCO2(value: number) {
  if (value <= 3000) return 100;
  if (value <= 3500) return 80;
  if (value <= 4000) return 60;
  if (value <= 5000) return 30;
  return 0;
}

function scoreHumidity(value: number) {
  if (value >= 50 && value <= 60) return 100;
  if ((value >= 45 && value < 50) || (value > 60 && value <= 65)) return 80;
  if ((value >= 40 && value < 45) || (value > 65 && value <= 70)) return 60;
  if ((value >= 35 && value < 40) || (value > 70 && value <= 80)) return 30;
  return 0;
}

function scoreMortality(rate: number) {
  if (rate === 0) return 100;
  if (rate <= 0.05) return 90;
  if (rate <= 0.1) return 75;
  if (rate <= 0.2) return 50;
  if (rate <= 0.3) return 25;
  return 0;
}

function scoreGrowth(actual: number, expected: number) {
  if (expected <= 0) return null;
  const ratio = (actual / expected) * 100;
  if (ratio >= 100) return 100;
  if (ratio >= 95) return 90;
  if (ratio >= 90) return 75;
  if (ratio >= 85) return 50;
  if (ratio >= 80) return 25;
  return 0;
}

function conditionFor(score: number) {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Fair";
  if (score >= 40) return "Poor";
  return "Critical";
}

export default function FarmMonitoring() {
  const token = localStorage.getItem("wbpc_token");

  const [farms, setFarms] = useState<Farm[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [farmId, setFarmId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [form, setForm] = useState<FormState>(initialForm);
  const [records, setRecords] = useState<MonitoringRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyCondition, setHistoryCondition] = useState("All");
  const [historySort, setHistorySort] = useState("newest");

  useEffect(() => {
    async function loadFarms() {
      if (!token) {
        setError("Session expired. Please sign in again.");
        setLoading(false);
        return;
      }
      try {
        const response = await fetch(`${API_BASE}/api/farm-owner/dashboard`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load farms.");
        }
        const farmList = Array.isArray(result.data?.farms) ? result.data.farms : [];
        setFarms(farmList);
        if (farmList.length) setFarmId(String(farmList[0].id));
        else setError("No farms are assigned to your account.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load farm information.");
      } finally {
        setLoading(false);
      }
    }
    loadFarms();
  }, [token]);

  useEffect(() => {
    async function loadBatches() {
      if (!farmId || !token) {
        setBatches([]);
        setBatchId("");
        return;
      }
      setLoadingBatches(true);
      try {
        const response = await fetch(
          `${API_BASE}/api/farm-owner/batches?farmId=${encodeURIComponent(farmId)}`,
          { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }
        );
        if (!response.ok) {
          setBatches([]);
          setBatchId("");
          return;
        }
        const result = await response.json();
        const batchList = Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result?.data?.batches)
              ? result.data.batches
              : Array.isArray(result?.batches)
                ? result.batches
                : [];
        setBatches(batchList);
        setBatchId(batchList.length ? String(batchList[0].id) : "");
      } catch {
        setBatches([]);
        setBatchId("");
      } finally {
        setLoadingBatches(false);
      }
    }
    loadBatches();
  }, [farmId, token]);

  const selectedBatch = batches.find((b) => String(b.id) === batchId);
  const ageDays = useMemo(
    () => daysBetween(form.placementDate, form.date),
    [form.placementDate, form.date]
  );

  const currentBirdCount = Number(selectedBatch?.bird_count || 0);
  const deadBirds = Number(form.deadBirds || 0);
  const mortalityRate = currentBirdCount > 0 ? (deadBirds / currentBirdCount) * 100 : null;
  const mortalityScore = mortalityRate === null ? null : scoreMortality(mortalityRate);

  const sensorScores = useMemo(() => {
    const available: { key: string; weight: number; score: number }[] = [];
    const temp = Number(form.temperature);
    const targetTemp = Number(form.targetTemperature);
    const humidity = Number(form.humidity);
    const ammonia = Number(form.ammonia);
    const co2 = Number(form.carbonDioxide);
    if (form.temperature !== "" && form.targetTemperature !== "")
      available.push({ key: "Temperature", weight: 30, score: scoreTemperature(temp, targetTemp) });
    if (form.ammonia !== "")
      available.push({ key: "Ammonia", weight: 30, score: scoreAmmonia(ammonia) });
    if (form.carbonDioxide !== "")
      available.push({ key: "CO₂", weight: 20, score: scoreCO2(co2) });
    if (form.humidity !== "")
      available.push({ key: "Humidity", weight: 15, score: scoreHumidity(humidity) });

    // Methane is logged but excluded from the score until its sensor and threshold are validated.
    const totalWeight = available.reduce((sum, item) => sum + item.weight, 0);
    const score = totalWeight > 0
      ? available.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight
      : null;
    return { available, score };
  }, [form.temperature, form.targetTemperature, form.ammonia, form.carbonDioxide, form.humidity]);

  const growthScore = form.weight !== "" && form.expectedWeight !== ""
    ? scoreGrowth(Number(form.weight), Number(form.expectedWeight))
    : null;

  const overallScore =
    sensorScores.score !== null && mortalityScore !== null && growthScore !== null
      ? Math.round(0.5 * sensorScores.score + 0.3 * mortalityScore + 0.2 * growthScore)
      : null;

  const criticalSensorWarning =
    (form.ammonia !== "" && Number(form.ammonia) > 25) ||
    (form.carbonDioxide !== "" && Number(form.carbonDioxide) > 5000) ||
    (form.temperature !== "" && form.targetTemperature !== "" &&
      Math.abs(Number(form.temperature) - Number(form.targetTemperature)) > 4);

  const condition = overallScore === null ? "Awaiting complete data" : conditionFor(overallScore);

  // History utilities: these operate on the temporary in-memory session list.
  const filteredRecords = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    let list = records.filter((record) => {
      const textMatch = !query || [record.farmName, record.batchName, record.zoneName, record.date, record.notes]
        .some((value) => String(value ?? "").toLowerCase().includes(query));
      const conditionMatch = historyCondition === "All" || record.zoneCondition === historyCondition;
      return textMatch && conditionMatch;
    });
    list = [...list].sort((a, b) => historySort === "newest"
      ? b.date.localeCompare(a.date) || b.id - a.id
      : a.date.localeCompare(b.date) || a.id - b.id);
    return list;
  }, [records, historySearch, historyCondition, historySort]);

  const sessionStats = useMemo(() => {
    const scored = records.filter((record) => record.zoneScore !== null);
    const average = scored.length ? scored.reduce((sum, record) => sum + (record.zoneScore || 0), 0) / scored.length : null;
    const critical = records.filter((record) => record.zoneCondition === "Critical Warning" || record.zoneCondition === "Critical").length;
    const totalDeaths = records.reduce((sum, record) => sum + Number(record.deadBirds || 0), 0);
    return { total: records.length, scored: scored.length, average, critical, totalDeaths };
  }, [records]);

  function deleteRecord(recordId: number) {
    setRecords((current) => current.filter((record) => record.id !== recordId));
  }

  function clearSessionHistory() {
    if (records.length && window.confirm("Clear all monitoring records from this temporary session?")) {
      setRecords([]);
    }
  }

  function exportHistoryCSV() {
    if (!records.length) { setMessage("There are no session records to export."); return; }
    const headers = ["Date", "Farm", "Batch", "Zone", "Age days", "Temperature", "Humidity", "Ammonia", "CO2", "Methane", "Dead birds", "Average weight", "Score", "Condition", "Notes"];
    const rows = records.map((r) => [r.date, r.farmName, r.batchName, r.zoneName, r.ageDays, r.temperature, r.humidity, r.ammonia, r.carbonDioxide, r.methane, r.deadBirds, r.weight, r.zoneScore ?? "", r.zoneCondition, r.notes]);
    const escapeCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `farm-monitoring-session-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  }

  function getConditionBadgeStyle(value: string): React.CSSProperties {
    const palette: Record<string, { background: string; color: string }> = {
      Excellent: { background: "#dcfce7", color: "#166534" },
      Good: { background: "#d1fae5", color: "#065f46" },
      Fair: { background: "#fef9c3", color: "#854d0e" },
      Poor: { background: "#fed7aa", color: "#9a3412" },
      Critical: { background: "#fee2e2", color: "#991b1b" },
      "Critical Warning": { background: "#fee2e2", color: "#991b1b" },
      "Awaiting complete data": { background: "#e2e8f0", color: "#334155" },
    };
    return { borderRadius: 999, padding: "5px 10px", fontWeight: 700, fontSize: 12, whiteSpace: "nowrap", ...(palette[value] || palette["Awaiting complete data"]) };
  }

  function formatScore(value: number | null) { return value === null ? "—" : `${value}/100`; }
  function recordSummary(record: MonitoringRecord) {
    return `${record.farmName} / ${record.batchName} / ${record.zoneName} / ${record.date}`;
  }


  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((previous) => ({ ...previous, [e.target.name]: e.target.value }));
    setMessage("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!farmId) return setError("Please select a farm.");
    if (!batchId) return setError("Please select a poultry batch.");
    if (!form.zoneName.trim()) return setError("Please enter the zone name.");
    if (!form.placementDate) return setError("Please enter the batch placement date.");
    if (ageDays === null || ageDays < 0) return setError("Placement date cannot be after the report date.");
    if (currentBirdCount <= 0) return setError("This batch has no valid bird-count value. Mortality scoring needs a bird count.");
    if (deadBirds > currentBirdCount) return setError("Dead birds cannot exceed the batch bird count.");
    if (sensorScores.score === null) return setError("Enter the required IoT measurements to calculate the sensor score.");
    if (mortalityScore === null) return setError("Mortality score cannot be calculated without the batch bird count.");
    if (growthScore === null) return setError("Enter actual average weight and expected age-based weight to calculate growth score.");

    const numericFields = [
      "temperature", "targetTemperature", "humidity", "ammonia",
      "carbonDioxide", "methane", "deadBirds", "weight", "expectedWeight",
    ] as const;
    for (const field of numericFields) {
      const value = form[field];
      if (value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
        return setError(`${field} must be a valid non-negative number.`);
      }
    }

    const selectedFarm = farms.find((farm) => String(farm.id) === farmId);
    const batch = selectedBatch;
    const record: MonitoringRecord = {
      id: Date.now(),
      farmName: selectedFarm?.farm_name || "Unknown farm",
      batchName: batch?.batch_name || "Unknown batch",
      zoneName: form.zoneName,
      date: form.date,
      ageDays,
      temperature: form.temperature,
      humidity: form.humidity,
      ammonia: form.ammonia,
      carbonDioxide: form.carbonDioxide,
      methane: form.methane,
      deadBirds: form.deadBirds,
      weight: form.weight,
      zoneScore: overallScore,
      zoneCondition: criticalSensorWarning ? "Critical Warning" : condition,
      notes: form.notes,
    };
    try {
      const response = await fetch(`${API_BASE}/api/farm-owner/farm-monitoring`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
body: JSON.stringify({
  farm_id: farmId,
  batch_id: batchId,

  zone_name: form.zoneName,
  report_date: form.date,
  placement_date: form.placementDate,
  bird_age_days: ageDays,

  temperature_c: Number(form.temperature),
  humidity_percent: Number(form.humidity),
  ammonia_ppm: Number(form.ammonia),
  carbon_dioxide_ppm: Number(form.carbonDioxide),
  methane_ppm: form.methane === "" ? null : Number(form.methane),

  average_weight_kg: Number(form.weight),
  mortality_count: Number(form.deadBirds),
  mortality_rate: mortalityRate,

  expected_weight_kg: Number(form.expectedWeight),
  growth_score: growthScore,
  condition_score: overallScore,
  zone_score: overallScore,

  notes: form.notes,
}),
}); // CLOSE THE FETCH HERE



      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Backend could not save the monitoring readings.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save monitoring readings.");
      return;
    }

    setRecords((previous) => [record, ...previous]);
    setMessage("Environmental readings saved to the backend. Other report details remain in temporary session history.");
    setForm((previous) => ({
      ...previous,
      zoneName: "",
      temperature: "",
      targetTemperature: "",
      humidity: "",
      ammonia: "",
      carbonDioxide: "",
      methane: "",
      deadBirds: "0",
      weight: "",
      expectedWeight: "",
      notes: "",
    }));
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "12px", borderRadius: "8px",
    border: "1px solid #cbd5e1", background: "#fff", color: "#111827",
    fontSize: "14px", boxSizing: "border-box",
  };
  const fieldStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: "8px" };
  const labelStyle: React.CSSProperties = { fontWeight: 600, color: "#334155", fontSize: "14px" };
  const cardStyle: React.CSSProperties = {
    background: "#fff", border: "1px solid #e2e8f0", borderRadius: "14px",
    padding: "24px", boxShadow: "0 3px 12px rgba(0,0,0,0.04)",
  };

  if (loading) return <div style={{ padding: 30, color: "#fff" }}>Loading Farm Monitoring...</div>;

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: "auto", fontFamily: "Arial, sans-serif", color: "#fff" }}>
      <div style={{ marginBottom: 25 }}>
        <h1 style={{ marginBottom: 10 }}>Farm Monitor</h1>
        <p style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
          Record daily zone conditions, poultry age, mortality and growth. The Zone Condition Score uses a 50:30:20 ratio.
        </p>
      </div>

      {error && <div style={{ background: "#fee2e2", color: "#991b1b", padding: 14, borderRadius: 10, marginBottom: 20 }}>{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 22 }}>
        {[
          { title: "Reports in session", value: sessionStats.total, detail: "Temporary records" },
          { title: "Reports scored", value: sessionStats.scored, detail: "Complete score inputs" },
          { title: "Average score", value: sessionStats.average === null ? "—" : `${sessionStats.average.toFixed(1)}/100`, detail: "Across scored entries" },
          { title: "Critical warnings", value: sessionStats.critical, detail: "Safety override or critical" },
          { title: "Deaths recorded", value: sessionStats.totalDeaths, detail: "Sum in session history" },
        ].map((item) => (
          <div key={item.title} style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 18, color: "#334155" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: .5 }}>{item.title}</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: "#166534", marginTop: 7 }}>{item.value}</div>
            <small style={{ color: "#64748b" }}>{item.detail}</small>
          </div>
        ))}
      </div>

      <div style={{ background: "#fff7ed", color: "#9a3412", border: "1px solid #fed7aa", padding: 15, borderRadius: 10, marginBottom: 20 }}>
        <strong>Scoring notice:</strong> thresholds are provisional and should be reviewed against poultry-management guidance and your farm's operating protocol. These records are currently held in browser session state only.
      </div>

      <form onSubmit={handleSubmit} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 24 }}>
        <h2 style={{ color: "#166534", margin: 0 }}>Daily Zone Report</h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 20 }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>Farm</label>
            <select style={inputStyle} value={farmId} onChange={(e) => setFarmId(e.target.value)} required>
              <option value="">Select farm</option>
              {farms.map((farm) => <option key={farm.id} value={String(farm.id)}>{farm.farm_name}</option>)}
            </select>
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Poultry Batch</label>
            <select style={inputStyle} value={batchId} onChange={(e) => setBatchId(e.target.value)} disabled={!farmId || loadingBatches}>
              <option value="">{loadingBatches ? "Loading batches..." : "Select batch"}</option>
              {(Array.isArray(batches) ? batches : []).map((batch) => (
                <option key={batch.id} value={String(batch.id)}>{batch.batch_name}{batch.bird_count !== undefined ? ` (${batch.bird_count} birds)` : ""}</option>
              ))}
            </select>
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Zone / Map Zone Name</label>
            <input style={inputStyle} name="zoneName" value={form.zoneName} onChange={handleChange} placeholder="Enter the zone name shown on your map" required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Report Date</label>
            <input style={inputStyle} type="date" name="date" value={form.date} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Batch Placement Date</label>
            <input style={inputStyle} type="date" name="placementDate" value={form.placementDate} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Calculated Poultry Age</label>
            <div style={{ ...inputStyle, background: "#f1f5f9", fontWeight: 700 }}>
              {ageDays === null ? "Enter placement date" : ageDays < 0 ? "Invalid date" : `${ageDays} days`}
            </div>
          </div>
        </div>

        <h3 style={{ color: "#166534", marginBottom: -8 }}>IoT Sensors (50% of total score)</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>Temperature (°C)</label>
            <input style={inputStyle} type="number" step="any" name="temperature" value={form.temperature} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Age-based Target Temperature (°C)</label>
            <input style={inputStyle} type="number" step="any" name="targetTemperature" value={form.targetTemperature} onChange={handleChange} placeholder="Set target for this age" required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Humidity (%)</label>
            <input style={inputStyle} type="number" step="any" name="humidity" value={form.humidity} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Ammonia (NH₃ ppm)</label>
            <input style={inputStyle} type="number" step="any" name="ammonia" value={form.ammonia} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>CO₂ (ppm)</label>
            <input style={inputStyle} type="number" step="any" name="carbonDioxide" value={form.carbonDioxide} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Methane (optional; logged, not scored yet)</label>
            <input style={inputStyle} type="number" step="any" name="methane" value={form.methane} onChange={handleChange} />
          </div>
        </div>

        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 18, color: "#334155" }}>
          <strong>Live IoT score preview:</strong> {sensorScores.score === null ? "Enter readings" : formatScore(Math.round(sensorScores.score))}
          {sensorScores.available.map((item) => <div key={item.key} style={{ marginTop: 6 }}>{item.key}: {item.score}/100</div>)}
          <small style={{ display: "block", marginTop: 8 }}>Methane is recorded but excluded until its sensor-specific scoring thresholds are validated. Missing sensor inputs are not treated as zero; available IoT weights are proportionally rescaled.</small>
        </div>

        <h3 style={{ color: "#166534", marginBottom: -8 }}>Mortality (30% of total score)</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>Dead Birds Today</label>
            <input style={inputStyle} type="number" min="0" step="1" name="deadBirds" value={form.deadBirds} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Batch bird count (from batch data)</label>
            <div style={{ ...inputStyle, background: "#f1f5f9" }}>{currentBirdCount || "Unavailable"}</div>
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Daily mortality rate</label>
            <div style={{ ...inputStyle, background: "#f1f5f9" }}>{mortalityRate === null ? "Bird count unavailable" : `${mortalityRate.toFixed(3)}%`}</div>
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Mortality score</label>
            <div style={{ ...inputStyle, background: "#f1f5f9" }}>{mortalityScore === null ? "Unavailable" : `${mortalityScore}/100`}</div>
          </div>
        </div>

        <h3 style={{ color: "#166534", marginBottom: -8 }}>Growth (20% of total score)</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>Actual Average Bird Weight (kg)</label>
            <input style={inputStyle} type="number" step="any" name="weight" value={form.weight} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Expected Weight for Age (kg)</label>
            <input style={inputStyle} type="number" step="any" name="expectedWeight" value={form.expectedWeight} onChange={handleChange} required />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Growth score</label>
            <div style={{ ...inputStyle, background: "#f1f5f9" }}>{growthScore === null ? "Enter both weights" : `${growthScore}/100`}</div>
          </div>
        </div>

        <div style={{ background: criticalSensorWarning ? "#fee2e2" : "#f0fdf4", border: `1px solid ${criticalSensorWarning ? "#fca5a5" : "#bbf7d0"}`, borderRadius: 12, padding: 20, color: criticalSensorWarning ? "#991b1b" : "#166534" }}>
          <h3 style={{ marginTop: 0 }}>Zone Condition Score Preview</h3>
          <div style={{ fontSize: 32, fontWeight: 800 }}>{overallScore === null ? "-- / 100" : `${overallScore} / 100`}</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>{criticalSensorWarning ? "CRITICAL WARNING — sensor override" : condition}</div>
          <div style={{ marginTop: 10 }}>Formula: 50% IoT + 30% Mortality + 20% Growth</div>
          {criticalSensorWarning && <p style={{ marginBottom: 0 }}>A configured severe reading triggers a warning independently of the weighted score.</p>}
          {overallScore === null && <small>Complete the required measurements, mortality and weight data to calculate the preview.</small>}
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Observations / Notes</label>
          <textarea style={{ ...inputStyle, minHeight: 110, resize: "vertical" }} name="notes" value={form.notes} onChange={handleChange} placeholder="Observations, ventilation, litter, corrective actions..." />
        </div>

        <button type="submit" style={{ padding: "14px 20px", background: "#166534", color: "#fff", border: "none", borderRadius: 9, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          Add Daily Zone Report
        </button>
        {message && <div style={{ padding: 14, borderRadius: 8, background: "#dcfce7", color: "#166534" }}>{message}</div>}
      </form>

      <div style={{ ...cardStyle, marginTop: 30 }}>
        <h2 style={{ color: "#166534", marginTop: 0 }}>Zone Monitoring History</h2>
        <p style={{ color: "#64748b" }}>Session-only history. Database persistence and map-zone integration will be added separately.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "16px 0", alignItems: "end" }}>
          <div style={{ ...fieldStyle, minWidth: 220, flex: 1 }}>
            <label style={labelStyle}>Search history</label>
            <input style={inputStyle} value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Farm, batch, zone, date, notes" />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Condition filter</label>
            <select style={inputStyle} value={historyCondition} onChange={(e) => setHistoryCondition(e.target.value)}>
              {["All", "Excellent", "Good", "Fair", "Poor", "Critical", "Critical Warning", "Awaiting complete data"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>Sort by date</label>
            <select style={inputStyle} value={historySort} onChange={(e) => setHistorySort(e.target.value)}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            </select>
          </div>
          <button type="button" onClick={exportHistoryCSV} style={{ padding: "12px 15px", borderRadius: 8, border: "1px solid #166534", background: "#166534", color: "white", cursor: "pointer", fontWeight: 700 }}>Export CSV</button>
          <button type="button" onClick={clearSessionHistory} style={{ padding: "12px 15px", borderRadius: 8, border: "1px solid #dc2626", background: "#fff", color: "#dc2626", cursor: "pointer", fontWeight: 700 }}>Clear history</button>
        </div>
        <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>Showing {filteredRecords.length} of {records.length} records.</div>
        {records.length === 0 ? (
          <div style={{ padding: 25, textAlign: "center", background: "#f8fafc", borderRadius: 10, color: "#64748b" }}>No reports have been added in this session.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", color: "#334155", minWidth: 1200 }}>
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {["Date", "Farm", "Batch", "Zone", "Age", "Dead birds", "Temp", "Humidity", "NH₃", "CO₂", "Weight", "Score", "Condition", "Action"].map((heading) => (
                    <th key={heading} style={{ padding: 12, borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    {[record.date, record.farmName, record.batchName, record.zoneName, `${record.ageDays} days`, record.deadBirds, record.temperature, record.humidity, record.ammonia, record.carbonDioxide, record.weight, record.zoneScore === null ? "--" : record.zoneScore, record.zoneCondition].map((value, index) => (
                      <td key={index} style={{ padding: 12, borderBottom: "1px solid #e2e8f0" }}>{index === 12 ? <span style={getConditionBadgeStyle(String(value))}>{value}</span> : value}</td>
                    ))}
                    <td style={{ padding: 12, borderBottom: "1px solid #e2e8f0" }}><button type="button" title={recordSummary(record)} onClick={() => deleteRecord(record.id)} style={{ border: "1px solid #fecaca", background: "#fff1f2", color: "#be123c", padding: "6px 10px", borderRadius: 6, cursor: "pointer" }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ marginTop: 22, padding: 18, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.15)", borderRadius: 12, color: "#e2e8f0", lineHeight: 1.65 }}>
        <h3 style={{ marginTop: 0 }}>Score calculation reference</h3>
        <p><strong>Overall score:</strong> 50% sensor score + 30% mortality score + 20% growth score.</p>
        <p><strong>Sensor subscore:</strong> temperature 30%, ammonia 30%, CO₂ 20%, humidity 15% of the available sensor weighting. Methane is captured as a reading but excluded pending validated thresholds. Available sensor weights are rescaled.</p>
        <p><strong>Safety override:</strong> ammonia above 25 ppm, CO₂ above 5,000 ppm, or temperature more than 4°C from the entered target displays a Critical Warning independent of the score.</p>
        <p><strong>Limitations:</strong> this page currently stores history in React state only; refresh clears it. It does not yet save reports to the backend or automatically select a zone from the geographic map. Placement date and age target temperature are entered manually.</p>
      </div>
      <div style={{ marginTop: 18, textAlign: "center", color: "#94a3b8", fontSize: 12 }}>WB Poultry Care · Farm Monitoring · Session prototype</div>
    </div>
  );
}
