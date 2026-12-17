
import React from "react";

export default function FarmAlerts() {
  return (
    <div style={styles.page}>
      <h1>Alerts & Instructions</h1>

      <p>
        View farm alerts, poultry health recommendations and
        administrative instructions.
      </p>

      <div style={styles.card}>
        <h2>Farm Alerts</h2>
        <p>
          Farm-specific alerts will appear here when the alerts
          backend is connected.
        </p>
      </div>

      <div style={styles.card}>
        <h2>Recommendations</h2>
        <p>
          Recommendations regarding poultry health, shed
          environmental conditions, feed and water will appear here.
        </p>
      </div>

      <div style={styles.card}>
        <h2>Admin Instructions</h2>
        <p>
          Important messages and instructions from the
          administration will appear here.
        </p>
      </div>

      <div style={styles.card}>
        <h2>Notifications</h2>
        <p>
          Notifications related to farm activities and
          reporting will be displayed here.
        </p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: "30px",
    maxWidth: "1000px",
    margin: "auto",
    fontFamily: "Arial, sans-serif",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #ddd",
    borderRadius: "12px",
    padding: "25px",
    marginTop: "20px",
    boxShadow: "0 2px 5px rgba(0,0,0,0.05)",
  },
};
