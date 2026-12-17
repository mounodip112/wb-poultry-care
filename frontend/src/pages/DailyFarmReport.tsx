import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

interface Farm {
  id: number | string;
  farm_name: string;
}

interface Batch {
  id: number | string;
  batch_name: string;
  bird_count?: number;
}

interface DashboardResponse {
  success?: boolean;
  message?: string;
  data?: {
    farms?: Farm[];
  };
}

interface BatchResponse {
  data?: Batch[];
  batches?: Batch[];
}

interface DailyReportPayload {
  farmId: string;
  batchId: string | null;
  reportDate: string;
  totalBirds: number | null;
  mortalityCount: number;
  feedConsumptionKg: number;
  waterConsumptionLitres: number;
  averageWeightKg: number | null;
  eggProductionCount: number;
}

const defaultDate = () => new Date().toISOString().slice(0, 10);

export default function DailyFarmReport() {
  const navigate = useNavigate();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [farmId, setFarmId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [reportDate, setReportDate] = useState(defaultDate());
  const [mortality, setMortality] = useState("");
  const [feed, setFeed] = useState("");
  const [water, setWater] = useState("");
  const [weight, setWeight] = useState("");
  const [eggs, setEggs] = useState("");
  const [totalBirds, setTotalBirds] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const token = localStorage.getItem("wbpc_token");

  const selectedFarm = useMemo(
    () => farms.find((farm) => String(farm.id) === farmId),
    [farms, farmId]
  );

  const selectedBatch = useMemo(
    () => (Array.isArray(batches) ? batches : []).find((batch) => String(batch.id) === batchId),
    [batches, batchId]
  );

  const remainingBirds = useMemo(() => {
    const total = Number(totalBirds);
    const dead = Number(mortality || 0);
    if (totalBirds === "" || mortality === "") return null;
    if (!Number.isFinite(total) || !Number.isFinite(dead)) return null;
    return total - dead;
  }, [totalBirds, mortality]);

  // ---------------------------------------------------------------------------
  // Load farm information for the logged-in owner.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    async function loadFarms() {
      setLoading(true);
      setError("");

      if (!token) {
        setError("Your session token is missing. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE}/api/farm-owner/dashboard`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const result: DashboardResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load farms.");
        }

        const farmList = result.data?.farms || [];

        if (!cancelled) {
          setFarms(farmList);
          if (farmList.length > 0) {
            setFarmId(String(farmList[0].id));
          } else {
            setFarmId("");
            setError("No farms are currently assigned to your account.");
          }
        }
      } catch (err) {
        if (!cancelled) {
          const messageText =
            err instanceof Error ? err.message : "Unable to load farm information.";
          setError(messageText);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFarms();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // ---------------------------------------------------------------------------
  // Load batches whenever the farm selection changes.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    async function loadBatches() {
      if (!farmId) {
        setBatches([]);
        setBatchId("");
        return;
      }

      setLoadingBatches(true);

      try {
        const response = await fetch(
          `${API_BASE}/api/farm-owner/batches?farmId=${encodeURIComponent(farmId)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          }
        );

        if (!response.ok) {
          if (!cancelled) {
            setBatches([]);
            setBatchId("");
          }
          return;
        }

        const result = await response.json();
        const batchList: Batch[] = Array.isArray(result)
          ? result
          : (result as BatchResponse).data ||
            (result as BatchResponse).batches ||
            [];

        if (!cancelled) {
          setBatches(batchList);
          setBatchId(batchList.length > 0 ? String(batchList[0].id) : "");
        }
      } catch {
        if (!cancelled) {
          setBatches([]);
          setBatchId("");
        }
      } finally {
        if (!cancelled) setLoadingBatches(false);
      }
    }

    loadBatches();

    return () => {
      cancelled = true;
    };
  }, [farmId, token]);

  // ---------------------------------------------------------------------------
  // Numeric field validation helpers.
  // ---------------------------------------------------------------------------
  function isNonNegativeNumber(value: string, fieldName: string): string | null {
    if (value.trim() === "") return null;
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue)) {
      return `${fieldName} must be a valid number.`;
    }
    if (numberValue < 0) {
      return `${fieldName} cannot be negative.`;
    }
    return null;
  }

  function validateForm(): string | null {
    if (!farmId) return "Please select a farm.";
    if (!reportDate) return "Please select a report date.";

    const totalError = isNonNegativeNumber(totalBirds, "Total birds");
    if (totalError) return totalError;

    const mortalityError = isNonNegativeNumber(mortality, "Mortality");
    if (mortalityError) return mortalityError;

    const feedError = isNonNegativeNumber(feed, "Feed consumption");
    if (feedError) return feedError;

    const waterError = isNonNegativeNumber(water, "Water consumption");
    if (waterError) return waterError;

    const weightError = isNonNegativeNumber(weight, "Average weight");
    if (weightError) return weightError;

    const eggsError = isNonNegativeNumber(eggs, "Egg production");
    if (eggsError) return eggsError;

    if (totalBirds !== "" && mortality !== "") {
      if (Number(mortality) > Number(totalBirds)) {
        return "Mortality cannot be greater than the total bird count.";
      }
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // Build the request payload using the existing API field names.
  // ---------------------------------------------------------------------------
  function buildPayload(): DailyReportPayload {
    return {
      farmId,
      batchId: batchId || null,
      reportDate,
      totalBirds: totalBirds === "" ? null : Number(totalBirds),
      mortalityCount: Number(mortality || 0),
      feedConsumptionKg: Number(feed || 0),
      waterConsumptionLitres: Number(water || 0),
      averageWeightKg: weight === "" ? null : Number(weight),
      eggProductionCount: Number(eggs || 0),
    };
  }

  // ---------------------------------------------------------------------------
  // Submit daily report to the backend.
  // ---------------------------------------------------------------------------
  async function submitReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!token) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/api/farm-owner/daily-report`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(buildPayload()),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to submit report.");
      }

      setMessage("Daily farm report submitted successfully!");
      clearReportFields();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit the report."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Clear editable report values after successful submission.
  // ---------------------------------------------------------------------------
  function clearReportFields() {
    setMortality("");
    setFeed("");
    setWater("");
    setWeight("");
    setEggs("");
    setTotalBirds("");
  }

  // ---------------------------------------------------------------------------
  // Return to the Farm Owner dashboard using React Router navigation.
  // ---------------------------------------------------------------------------
  function goToDashboard() {
    navigate("/farm-owner");
  }

  // ---------------------------------------------------------------------------
  // Reusable visual styles. Explicit colors are applied to avoid inherited
  // stylesheets making the text or form controls invisible.
  // ---------------------------------------------------------------------------
  const styles: Record<string, React.CSSProperties> = {
    page: {
      minHeight: "100vh",
      width: "100%",
      backgroundColor: "#f1f5f1",
      color: "#17202a",
      padding: "clamp(12px, 4vw, 32px)",
      boxSizing: "border-box",
      fontFamily: "Arial, Helvetica, sans-serif",
    },
    container: {
      maxWidth: "940px",
      width: "100%",
      margin: "0 auto",
      backgroundColor: "#ffffff",
      color: "#17202a",
      padding: "clamp(18px, 4vw, 36px)",
      borderRadius: "16px",
      boxShadow: "0 8px 26px rgba(15, 23, 42, 0.09)",
      boxSizing: "border-box",
    },
    header: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "16px",
      flexWrap: "wrap",
      marginBottom: "20px",
    },
    backButton: {
      backgroundColor: "#475569",
      color: "#ffffff",
      border: "none",
      borderRadius: "9px",
      padding: "11px 16px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: "14px",
    },
    title: {
      color: "#14532d",
      fontSize: "clamp(24px, 4vw, 32px)",
      lineHeight: 1.25,
      margin: "8px 0",
    },
    subtitle: {
      color: "#475569",
      fontSize: "15px",
      lineHeight: 1.6,
      margin: "0 0 26px",
    },
    sectionTitle: {
      color: "#166534",
      fontSize: "18px",
      margin: "24px 0 14px",
      borderBottom: "1px solid #e5e7eb",
      paddingBottom: "9px",
    },
    field: {
      display: "flex",
      flexDirection: "column",
      gap: "7px",
      marginBottom: "18px",
      minWidth: 0,
    },
    label: {
      color: "#1f2937",
      fontWeight: 700,
      fontSize: "14px",
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "12px 13px",
      border: "1px solid #cbd5e1",
      borderRadius: "9px",
      backgroundColor: "#ffffff",
      color: "#111827",
      fontSize: "15px",
      outlineColor: "#16a34a",
      minHeight: "44px",
    },
    select: {
      width: "100%",
      boxSizing: "border-box",
      padding: "12px 13px",
      border: "1px solid #cbd5e1",
      borderRadius: "9px",
      backgroundColor: "#ffffff",
      color: "#111827",
      fontSize: "15px",
      outlineColor: "#16a34a",
      minHeight: "44px",
    },
    helpText: {
      color: "#64748b",
      fontSize: "12px",
      lineHeight: 1.5,
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: "18px",
    },
    message: {
      backgroundColor: "#dcfce7",
      color: "#166534",
      border: "1px solid #86efac",
      borderRadius: "9px",
      padding: "13px 15px",
      marginBottom: "18px",
      fontWeight: 600,
    },
    error: {
      backgroundColor: "#fee2e2",
      color: "#991b1b",
      border: "1px solid #fecaca",
      borderRadius: "9px",
      padding: "13px 15px",
      marginBottom: "18px",
      fontWeight: 600,
    },
    info: {
      backgroundColor: "#eff6ff",
      color: "#1e40af",
      border: "1px solid #bfdbfe",
      borderRadius: "9px",
      padding: "13px 15px",
      marginBottom: "18px",
      lineHeight: 1.5,
    },
    submitButton: {
      backgroundColor: "#166534",
      color: "#ffffff",
      border: "none",
      borderRadius: "10px",
      padding: "14px 22px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: "15px",
      minHeight: "48px",
      width: "100%",
      marginTop: "8px",
    },
    disabledButton: {
      opacity: 0.65,
      cursor: "not-allowed",
    },
    footerNote: {
      marginTop: "18px",
      color: "#64748b",
      fontSize: "12px",
      lineHeight: 1.6,
    },
    loadingBox: {
      maxWidth: "940px",
      margin: "0 auto",
      padding: "30px",
      borderRadius: "14px",
      backgroundColor: "#ffffff",
      color: "#1f2937",
      boxShadow: "0 4px 15px rgba(0,0,0,0.08)",
    },
  };

  // ---------------------------------------------------------------------------
  // Loading view.
  // ---------------------------------------------------------------------------
  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingBox}>
          <h2 style={{ color: "#14532d", marginTop: 0 }}>Loading farm information</h2>
          <p style={{ color: "#475569", marginBottom: 0 }}>
            Please wait while your farm details are retrieved.
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Main report page.
  // ---------------------------------------------------------------------------
  return (
    <div style={styles.page}>
      <main style={styles.container}>
        <div style={styles.header}>
          <button
            type="button"
            style={styles.backButton}
            onClick={goToDashboard}
          >
            ← Back to Dashboard
          </button>
        </div>

        <h1 style={styles.title}>Submit Daily Farm Report</h1>
        <p style={styles.subtitle}>
          Record daily poultry performance, production, feed and water consumption,
          and mortality information.
        </p>

        {message && <div role="status" style={styles.message}>{message}</div>}
        {error && <div role="alert" style={styles.error}>{error}</div>}

        {!token && (
          <div role="alert" style={styles.error}>
            Your login session is unavailable. Please sign in again.
          </div>
        )}

        {farms.length === 0 && !error && (
          <div style={styles.info}>
            No farms were found. Please check your account or contact the administrator.
          </div>
        )}

        <form onSubmit={submitReport}>
          <h2 style={styles.sectionTitle}>Farm and Report Details</h2>

          <div style={styles.field}>
            <label htmlFor="farm-select" style={styles.label}>Farm</label>
            <select
              id="farm-select"
              style={styles.select}
              value={farmId}
              onChange={(event) => {
                setFarmId(event.target.value);
                setMessage("");
                setError("");
              }}
              required
            >
              <option value="">Select farm</option>
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.farm_name}
                </option>
              ))}
            </select>
            <span style={styles.helpText}>Choose the farm for this report.</span>
          </div>

          <div style={styles.field}>
            <label htmlFor="batch-select" style={styles.label}>Poultry Batch</label>
            <select
              id="batch-select"
              style={styles.select}
              value={batchId}
              onChange={(event) => setBatchId(event.target.value)}
              disabled={!farmId || loadingBatches}
            >
              <option value="">
                {loadingBatches ? "Loading batches..." : "Select batch (optional)"}
              </option>
          {(Array.isArray(batches) ? batches : []).map((batch) => (
  <option key={batch.id} value={String(batch.id)}>
    {batch.batch_name}
    {batch.bird_count !== undefined ? ` (${batch.bird_count} birds)` : ""}
  </option>
))}
            </select>
            <span style={styles.helpText}>
              {loadingBatches
                ? "Retrieving batches for the selected farm."
                : batches.length > 0
                  ? "Select the batch that this report relates to."
                  : "No batches are available for this farm. Batch selection is optional."}
            </span>
          </div>

          <div style={styles.field}>
            <label htmlFor="report-date" style={styles.label}>Report Date</label>
            <input
              id="report-date"
              style={styles.input}
              type="date"
              value={reportDate}
              onChange={(event) => setReportDate(event.target.value)}
              required
            />
          </div>

          <h2 style={styles.sectionTitle}>Bird Inventory</h2>

          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="total-birds" style={styles.label}>Total Birds</label>
              <input
                id="total-birds"
                style={styles.input}
                type="number"
                min="0"
                step="1"
                value={totalBirds}
                onChange={(event) => setTotalBirds(event.target.value)}
                placeholder="Enter total birds"
              />
              <span style={styles.helpText}>Current flock count, if known.</span>
            </div>

            <div style={styles.field}>
              <label htmlFor="mortality" style={styles.label}>Today's Mortality</label>
              <input
                id="mortality"
                style={styles.input}
                type="number"
                min="0"
                step="1"
                value={mortality}
                onChange={(event) => setMortality(event.target.value)}
                placeholder="Number of dead birds"
              />
              <span style={styles.helpText}>Enter the number of birds lost today.</span>
            </div>
          </div>

          {remainingBirds !== null && remainingBirds >= 0 && (
            <div style={styles.info}>
              Estimated birds remaining after today's mortality: {remainingBirds}
            </div>
          )}

          <h2 style={styles.sectionTitle}>Consumption and Performance</h2>

          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="feed" style={styles.label}>Feed Consumption (kg)</label>
              <input
                id="feed"
                style={styles.input}
                type="number"
                min="0"
                step="0.01"
                value={feed}
                onChange={(event) => setFeed(event.target.value)}
                placeholder="Feed consumed"
              />
              <span style={styles.helpText}>Total feed consumed today in kilograms.</span>
            </div>

            <div style={styles.field}>
              <label htmlFor="water" style={styles.label}>Water Consumption (litres)</label>
              <input
                id="water"
                style={styles.input}
                type="number"
                min="0"
                step="0.01"
                value={water}
                onChange={(event) => setWater(event.target.value)}
                placeholder="Water consumed"
              />
              <span style={styles.helpText}>Total water consumed today in litres.</span>
            </div>

            <div style={styles.field}>
              <label htmlFor="weight" style={styles.label}>Average Bird Weight (kg)</label>
              <input
                id="weight"
                style={styles.input}
                type="number"
                min="0"
                step="0.001"
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                placeholder="Average weight"
              />
              <span style={styles.helpText}>Optional average weight in kilograms.</span>
            </div>

            <div style={styles.field}>
              <label htmlFor="eggs" style={styles.label}>Egg Production</label>
              <input
                id="eggs"
                style={styles.input}
                type="number"
                min="0"
                step="1"
                value={eggs}
                onChange={(event) => setEggs(event.target.value)}
                placeholder="Number of eggs"
              />
              <span style={styles.helpText}>Enter eggs produced today, if applicable.</span>
            </div>
          </div>

          <button
            type="submit"
            style={{
              ...styles.submitButton,
              ...(submitting ? styles.disabledButton : {}),
            }}
            disabled={submitting || farms.length === 0}
          >
            {submitting ? "Submitting Report..." : "Submit Daily Report"}
          </button>

          <p style={styles.footerNote}>
            Please review the values before submitting. The report is sent to the
            farm reporting service using your authenticated account.
          </p>
        </form>

        {/* Selected farm summary helps keep the form context visible. */}
        {selectedFarm && (
          <div style={{ ...styles.info, marginTop: "24px", marginBottom: 0 }}>
            <strong>Selected farm:</strong> {selectedFarm.farm_name}
            {selectedBatch && (
              <span> | <strong>Selected batch:</strong> {selectedBatch.batch_name}</span>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
