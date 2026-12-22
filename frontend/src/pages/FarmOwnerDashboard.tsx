import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f7f2",
    padding: "24px",
    fontFamily: "Arial, sans-serif",
    color: "#1f2937",
  },
  container: {
    maxWidth: "1400px",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    marginBottom: "28px",
  },
  brand: {
    fontSize: "28px",
    fontWeight: 800,
    color: "#166534",
    margin: 0,
  },
  subtitle: {
    color: "#6b7280",
    marginTop: "6px",
  },
  button: {
    background: "#166534",
    color: "white",
    border: "none",
    padding: "12px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "18px",
    marginBottom: "24px",
  },
  card: {
    background: "#ffffff",
    padding: "22px",
    borderRadius: "16px",
    boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
    border: "1px solid #e5e7eb",
  },
  cardTitle: {
    fontSize: "14px",
    color: "#6b7280",
    marginBottom: "12px",
  },
  number: {
    fontSize: "30px",
    fontWeight: 800,
    margin: "0 0 8px 0",
  },
  sectionTitle: {
    fontSize: "22px",
    fontWeight: 700,
    marginBottom: "18px",
  },
  status: {
    display: "inline-block",
    padding: "7px 12px",
    borderRadius: "30px",
    fontSize: "13px",
    fontWeight: 700,
  },
  actionCard: {
    background: "#ffffff",
    padding: "20px",
    borderRadius: "14px",
    border: "1px solid #e5e7eb",
    cursor: "pointer",
    transition: "transform 0.15s ease, box-shadow 0.15s ease",
  },
  logoutButton: {
    background: "#991b1b",
    color: "white",
    border: "none",
    padding: "12px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },
  helperText: {
    color: "#6b7280",
    fontSize: "13px",
    lineHeight: 1.6,
  },
};

const quickActions = [
  {
    icon: "🐔",
    title: "Manage Poultry Batches",
    description: "Add batches, update bird details and manage flock records.",
  },
  {
    icon: "📋",
    title: "Submit Daily Report",
    description: "Record mortality, feed, water, weight and egg production.",
  },
  {
    icon: "🌡️",
    title: "Farm Monitoring",
    description: "Monitor farm zones, poultry conditions, environmental readings and flock health.",
  },
  {
    icon: "🔔",
    title: "Alerts & Instructions",
    description: "View alerts, recommendations and admin instructions.",
  },
];

type DashboardData = {
  farms: any[];
  overview: {
    totalBirds: number;
    activeBatches: number;
    todayMortality: number;
    todayEggProduction: number;
  };
  monitoring: {
    temperature_c: number | null;
    humidity_percent: number | null;
    ammonia_ppm: number | null;
    carbon_dioxide_ppm: number | null;
    methane_ppm: number | null;
    average_weight_kg: number | null;
    recorded_at: string | null;
  } | null;
  safety: {
    zone: string | null;
    risk_score: number | null;
    explanation: string | null;
    assessed_at: string | null;
  } | null;
};

export default function FarmOwnerDashboard() {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] =
    useState<DashboardData | null>(null);

  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [activeModule, setActiveModule] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const token = localStorage.getItem("wbpc_token");

        if (!token) {
          setDashboardError(
            "Login token not found. Please log in again."
          );
          return;
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/farm-owner/dashboard`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load dashboard."
          );
        }

        setDashboardData(result.data);
      } catch (error: any) {
        setDashboardError(
          error.message || "Unable to load dashboard data."
        );
      } finally {
        setDashboardLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const handleAction = (title: string) => {
    const routeMap: Record<string, string> = {
      "Manage Poultry Batches": "/manage-poultry-batches",
      "Submit Daily Report": "/daily-farm-report",
      "Farm Monitoring": "/farm-monitoring",
      "Alerts & Instructions": "/farm-alerts",
    };

    const targetRoute = routeMap[title];

    if (targetRoute) {
      navigate(targetRoute);
      return;
    }

    // Farm Profile is displayed within this dashboard.
    setActiveModule(title);
  };

  const handleLogout = () => {
    localStorage.removeItem("wbpc_token");
    navigate("/login");
  };

  const overview = dashboardData?.overview;
  const monitoring = dashboardData?.monitoring;
  const safety = dashboardData?.safety;
  const farms = dashboardData?.farms || [];

  const formatValue = (value: any) => {
    if (value === null || value === undefined) return "—";
    return value;
  };

  const formatZone = (zone: string | null | undefined) => {
    if (!zone) return "NOT ASSESSED";
    return zone.toUpperCase();
  };

  const zoneColors: Record<string, { background: string; color: string }> = {
    GREEN: { background: "#dcfce7", color: "#166534" },
    SAFE: { background: "#dcfce7", color: "#166534" },
    YELLOW: { background: "#fef9c3", color: "#854d0e" },
    WARNING: { background: "#fef9c3", color: "#854d0e" },
    ORANGE: { background: "#ffedd5", color: "#9a3412" },
    RISK: { background: "#ffedd5", color: "#9a3412" },
    RED: { background: "#fee2e2", color: "#991b1b" },
    CRITICAL: { background: "#fee2e2", color: "#991b1b" },
  };

  const currentZone = formatZone(safety?.zone);

  const zoneStyle =
    zoneColors[currentZone] || {
      background: "#e5e7eb",
      color: "#374151",
    };

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* HEADER: farm owner controls and account navigation */}
        <header style={styles.header}>
          <div>
            <h1 style={styles.brand}>WB POULTRY CARE</h1>
            <p style={styles.subtitle}>Farm Owner Dashboard</p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              style={styles.button}
              onClick={() => handleAction("Farm Profile")}
            >
              My Farm Profile
            </button>
            <button
              style={{ ...styles.button, background: "#991b1b" }}
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </header>

        {/* LOADING */}
        {dashboardLoading && (
          <div style={styles.card}>
            <p>Loading farm dashboard data...</p>
          </div>
        )}

        {/* ERROR */}
        {dashboardError && (
          <div
            style={{
              ...styles.card,
              background: "#fee2e2",
              borderColor: "#fecaca",
              color: "#991b1b",
            }}
          >
            <strong>Dashboard Error</strong>
            <p>{dashboardError}</p>
          </div>
        )}

        {/* WELCOME */}
        <div style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            Welcome to your farm dashboard
          </h2>

          <p style={{ color: "#6b7280", lineHeight: 1.7 }}>
            Manage your poultry farm, monitor flock performance,
            submit daily reports and receive important instructions
            from administrators.
          </p>

          <span
            style={{
              ...styles.status,
              background: "#dcfce7",
              color: "#166534",
            }}
          >
            Farm Owner Portal
          </span>
        </div>

        {/* FARM INFORMATION: cards for each farm assigned to this owner */}
        <h2 style={{ ...styles.sectionTitle, marginTop: "28px" }}>
          My Farm Information
        </h2>

        {farms.length === 0 && !dashboardLoading ? (
          <div style={styles.card}>
            <p>No farm has been registered under your account yet.</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {farms.map((farm: any) => (
              <div style={styles.card} key={farm.id}>
                <h3 style={{ marginTop: 0, color: "#166534" }}>
                  {farm.farm_name || "Unnamed Farm"}
                </h3>

                <p>
                  <strong>Address:</strong>{" "}
                  {farm.address || "Not available"}
                </p>

                <p>
                  <strong>Village:</strong>{" "}
                  {farm.village_name || "Not available"}
                </p>

                <p>
                  <strong>Block:</strong>{" "}
                  {farm.block_name || "Not available"}
                </p>

                <p>
                  <strong>District:</strong>{" "}
                  {farm.subdistrict_name || "Not available"}
                </p>

                <p>
                  <strong>Approval Status:</strong>{" "}
                  {farm.approval_status || "Unknown"}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* OVERVIEW: current poultry and daily production metrics */}
        <h2 style={{ ...styles.sectionTitle, marginTop: "28px" }}>
          Farm Overview
        </h2>

        <div style={styles.grid}>
          <div style={styles.card}>
            <div style={styles.cardTitle}>Total Birds</div>

            <p style={styles.number}>
              {dashboardLoading
                ? "..."
                : formatValue(overview?.totalBirds)}
            </p>

            <p style={{ color: "#9ca3af", fontSize: "13px" }}>
              Birds in active batches
            </p>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTitle}>Active Batches</div>

            <p style={styles.number}>
              {dashboardLoading
                ? "..."
                : formatValue(overview?.activeBatches)}
            </p>

            <p style={{ color: "#9ca3af", fontSize: "13px" }}>
              Currently active batches
            </p>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTitle}>Today's Mortality</div>

            <p style={styles.number}>
              {dashboardLoading
                ? "..."
                : formatValue(overview?.todayMortality)}
            </p>

            <p style={{ color: "#9ca3af", fontSize: "13px" }}>
              Reported today
            </p>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTitle}>
              Today's Egg Production
            </div>

            <p style={styles.number}>
              {dashboardLoading
                ? "..."
                : formatValue(overview?.todayEggProduction)}
            </p>

            <p style={{ color: "#9ca3af", fontSize: "13px" }}>
              Eggs reported today
            </p>
          </div>
        </div>

        {/* SAFETY: latest safety-zone assessment and zone legend */}
        <h2 style={styles.sectionTitle}>Farm Safety Status</h2>

        <div style={styles.card}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "15px",
            }}
          >
            <div>
              <h3 style={{ marginTop: 0 }}>
                Current Safety Zone
              </h3>

              <p style={{ color: "#6b7280", lineHeight: 1.6 }}>
                {safety?.explanation ||
                  "Safety assessment will be available when sufficient monitoring data is available."}
              </p>
            </div>

            <span
              style={{
                ...styles.status,
                background: zoneStyle.background,
                color: zoneStyle.color,
              }}
            >
              {dashboardLoading ? "LOADING..." : currentZone}
            </span>
          </div>

          {safety?.risk_score !== null &&
            safety?.risk_score !== undefined && (
              <p>
                <strong>Risk Score:</strong>{" "}
                {safety.risk_score}
              </p>
            )}

          {safety?.assessed_at && (
            <p style={{ fontSize: "13px", color: "#6b7280" }}>
              Last assessed:{" "}
              {new Date(safety.assessed_at).toLocaleString()}
            </p>
          )}

          <div style={styles.grid}>
            <div
              style={{
                background: "#dcfce7",
                padding: "16px",
                borderRadius: "12px",
              }}
            >
              <strong>Zone 1 — Green</strong>
              <p style={{ marginBottom: 0 }}>Fully Safe</p>
            </div>

            <div
              style={{
                background: "#fef9c3",
                padding: "16px",
                borderRadius: "12px",
              }}
            >
              <strong>Zone 2 — Yellow</strong>
              <p style={{ marginBottom: 0 }}>Warning</p>
            </div>

            <div
              style={{
                background: "#ffedd5",
                padding: "16px",
                borderRadius: "12px",
              }}
            >
              <strong>Zone 3 — Orange</strong>
              <p style={{ marginBottom: 0 }}>Risk</p>
            </div>

            <div
              style={{
                background: "#fee2e2",
                padding: "16px",
                borderRadius: "12px",
              }}
            >
              <strong>Zone 4 — Red</strong>
              <p style={{ marginBottom: 0 }}>Critical</p>
            </div>
          </div>

          <p style={{ fontSize: "13px", color: "#6b7280" }}>
            Safety status is displayed from the latest database
            assessment and is not independently calculated by this page.
          </p>
        </div>

        {/* MONITORING: latest recorded environmental measurements */}
        <h2 style={{ ...styles.sectionTitle, marginTop: "28px" }}>
          Monitoring Snapshot
        </h2>

        <div style={styles.grid}>
          {[
            {
              name: "Temperature",
              unit: "°C",
              value: monitoring?.temperature_c,
            },
            {
              name: "Humidity",
              unit: "%",
              value: monitoring?.humidity_percent,
            },
            {
              name: "Ammonia (NH₃)",
              unit: "ppm",
              value: monitoring?.ammonia_ppm,
            },
            {
              name: "Carbon Dioxide (CO₂)",
              unit: "ppm",
              value: monitoring?.carbon_dioxide_ppm,
            },
            {
              name: "Methane (CH₄)",
              unit: "ppm",
              value: monitoring?.methane_ppm,
            },
            {
              name: "Average Bird Weight",
              unit: "kg",
              value: monitoring?.average_weight_kg,
            },
          ].map((item) => (
            <div style={styles.card} key={item.name}>
              <div style={styles.cardTitle}>{item.name}</div>

              <p style={styles.number}>
                {dashboardLoading
                  ? "..."
                  : formatValue(item.value)}
              </p>

              <p style={{ color: "#9ca3af", fontSize: "13px" }}>
                {item.value !== null && item.value !== undefined
                  ? item.unit
                  : `No measurement available ${item.unit}`}
              </p>
            </div>
          ))}
        </div>

        {monitoring?.recorded_at && (
          <p style={{ color: "#6b7280", fontSize: "13px" }}>
            Latest monitoring record:{" "}
            {new Date(monitoring.recorded_at).toLocaleString()}
          </p>
        )}

        {/* ACTIVE QUICK ACTION PANEL */}
        {activeModule && (
          <div
            style={{
              ...styles.card,
              marginBottom: "24px",
              border: "2px solid #166534",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <h2 style={{ margin: 0, color: "#166534" }}>
                {activeModule}
              </h2>

              <button
                style={styles.button}
                onClick={() => setActiveModule(null)}
              >
                Close
              </button>
            </div>

            {/* FARM PROFILE */}
            {activeModule === "Farm Profile" && (
              farms.length ? (
                farms.map((farm: any) => (
                  <div
                    key={farm.id}
                    style={{
                      marginTop: "18px",
                      borderTop: "1px solid #e5e7eb",
                      paddingTop: "12px",
                    }}
                  >
                    <h3>{farm.farm_name || "Unnamed Farm"}</h3>

                    <p>
                      <strong>Address:</strong>{" "}
                      {farm.address || "Not available"}
                    </p>

                    <p>
                      <strong>Village:</strong>{" "}
                      {farm.village_name || "Not available"}
                    </p>

                    <p>
                      <strong>Block:</strong>{" "}
                      {farm.block_name || "Not available"}
                    </p>

                    <p>
                      <strong>District:</strong>{" "}
                      {farm.subdistrict_name || "Not available"}
                    </p>

                    <p>
                      <strong>Approval status:</strong>{" "}
                      {farm.approval_status || "Unknown"}
                    </p>
                  </div>
                ))
              ) : (
                <p>No farm profile is available.</p>
              )
            )}

            {/* DAILY REPORT: retained fallback panel if this module is selected locally */}
            {activeModule === "Submit Daily Report" && (
              <div
                style={{
                  marginTop: "16px",
                  color: "#4b5563",
                  lineHeight: 1.7,
                }}
              >
                <p>
                  Daily-report module selected. Mortality, feed, water,
                  weight and egg-production entry will be connected to
                  the daily reporting form.
                </p>
              </div>
            )}

            {/* FARM MONITORING: retained explanatory fallback panel */}
            {activeModule === "Farm Monitoring" && (
              <div
                style={{
                  marginTop: "16px",
                  color: "#4b5563",
                  lineHeight: 1.7,
                }}
              >
                <p>
                  Environmental monitoring module selected. Recording
                  and viewing temperature, humidity and gas readings
                  will be connected to the monitoring form.
                </p>
              </div>
            )}

            {/* ALERTS: retained explanatory fallback panel */}
            {activeModule === "Alerts & Instructions" && (
              <div
                style={{
                  marginTop: "16px",
                  color: "#4b5563",
                  lineHeight: 1.7,
                }}
              >
                <p>
                  Alerts and instructions panel opened. This section
                  will display farm-specific notices once the
                  communication/alerts API is connected.
                </p>
              </div>
            )}
          </div>
        )}

        {/* QUICK ACTIONS: navigation to the dedicated farm-owner modules */}
        <h2 style={styles.sectionTitle}>Quick Actions</h2>

        <div style={styles.grid}>
          {quickActions.map((action) => (
            <div
              key={action.title}
              style={styles.actionCard}
              onClick={() => handleAction(action.title)}
              role="button"
              tabIndex={0}
              aria-label={`Open ${action.title}`}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleAction(action.title);
                }
              }}
            >
              <div
                style={{
                  fontSize: "30px",
                  marginBottom: "12px",
                }}
              >
                {action.icon}
              </div>

              <h3 style={{ fontSize: "17px" }}>
                {action.title}
              </h3>

              <p style={{ color: "#6b7280", lineHeight: 1.6 }}>
                {action.description}
              </p>

              <span style={{ color: "#166534", fontWeight: 700 }}>
                Open Module →
              </span>
            </div>
          ))}
        </div>

        {/* ADMIN COMMUNICATION */}
        <div
          style={{
            ...styles.card,
            marginTop: "24px",
            background: "#ecfdf5",
          }}
        >
          <h3 style={{ color: "#166534", marginTop: 0 }}>
            Admin Communication
          </h3>

          <p style={{ color: "#4b5563", lineHeight: 1.7 }}>
            Important farm instructions, registration updates and
            administrative messages will appear here once the
            communication module is connected.
          </p>
        </div>

        {/* FOOTER */}
        <footer
          style={{
            textAlign: "center",
            padding: "30px 10px",
            color: "#6b7280",
            fontSize: "13px",
          }}
        >
          WB POULTRY CARE | West Bengal Poultry Farm Management
        </footer>

      </div>
    </div>
  );
}
