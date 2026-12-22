import React, { useEffect, useState } from "react";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/farm-owner/batches`;

type Farm = {
  id: number | string;
  farm_name: string;
};

type Batch = {
  id: number | string;
  farm_id: number | string;
  farm_name?: string;
  batch_name: string;
  bird_type: string;
  bird_count: number;
  placement_date: string;
  housing_type?: string;
  batch_status?: string;
};

export default function ManagePoultryBatches() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [farmId, setFarmId] = useState("");
  const [batchName, setBatchName] = useState("");
  const [birdType, setBirdType] = useState("BROILER");
  const [birdCount, setBirdCount] = useState("");
  const [placementDate, setPlacementDate] = useState("");
  const [housingType, setHousingType] = useState("");

  const token = localStorage.getItem("wbpc_token");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      if (!token) {
        throw new Error("Login token not found. Please log in again.");
      }

      const response = await fetch(API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load batches.");
      }

      setFarms(result.data.farms || []);
      setBatches(result.data.batches || []);

      if (result.data.farms?.length > 0) {
        setFarmId(String(result.data.farms[0].id));
      }
    } catch (err: any) {
      setError(err.message || "Unable to load data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!farmId || !batchName.trim() || !birdCount || !placementDate) {
      setError("Please complete all required fields.");
      return;
    }

    if (Number(birdCount) <= 0 || !Number.isInteger(Number(birdCount))) {
      setError("Bird count must be a positive whole number.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          farm_id: farmId,
          batch_name: batchName,
          bird_type: birdType,
          bird_count: Number(birdCount),
          placement_date: placementDate,
          housing_type: housingType,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save batch.");
      }

      setMessage("Batch successfully added!");

      setBatchName("");
      setBirdCount("");
      setPlacementDate("");
      setHousingType("");

      await loadData();
    } catch (err: any) {
      setError(err.message || "Unable to save batch.");
    } finally {
      setSaving(false);
    }
  }

  const cardStyle: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 20,
    marginBottom: 20,
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: 12,
    marginTop: 6,
    marginBottom: 16,
    border: "1px solid #d1d5db",
    borderRadius: 8,
    boxSizing: "border-box",
  };

  if (loading) {
    return <div style={cardStyle}>Loading poultry batches...</div>;
  }

  return (
    <div style={{ color: "#1f2937" }}>
      <div style={cardStyle}>
        <h2 style={{ color: "#166534", marginTop: 0 }}>
          Manage Poultry Batches
        </h2>

        <p style={{ color: "#6b7280" }}>
          Add and monitor poultry batches belonging to your farms.
        </p>

        {error && (
          <div
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: 12,
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            style={{
              background: "#dcfce7",
              color: "#166534",
              padding: 12,
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            {message}
          </div>
        )}

        {farms.length === 0 ? (
          <p>No farms are registered to your account.</p>
        ) : (
          <form onSubmit={handleSubmit}>
            <label>Farm *</label>

            <select
              style={inputStyle}
              value={farmId}
              onChange={(e) => setFarmId(e.target.value)}
              required
            >
              {farms.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.farm_name}
                </option>
              ))}
            </select>

            <label>Batch Name *</label>

            <input
              style={inputStyle}
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g. Broiler Batch 01"
              required
            />

            <label>Poultry Type *</label>

            <select
              style={inputStyle}
              value={birdType}
              onChange={(e) => setBirdType(e.target.value)}
              required
            >
              <option value="BROILER">Broiler</option>
              <option value="LAYER">Layer</option>
              <option value="SONALI">Sonali</option>
              <option value="DUCK">Duck</option>
              <option value="OTHER">Other</option>
            </select>

            <label>Initial Bird Count *</label>

            <input
              type="number"
              min="1"
              step="1"
              style={inputStyle}
              value={birdCount}
              onChange={(e) => setBirdCount(e.target.value)}
              placeholder="Enter number of birds"
              required
            />

            <label>Placement Date *</label>

            <input
              type="date"
              style={inputStyle}
              value={placementDate}
              onChange={(e) => setPlacementDate(e.target.value)}
              required
            />

            <label>Housing Type</label>

            <select
              style={inputStyle}
              value={housingType}
              onChange={(e) => setHousingType(e.target.value)}
            >
              <option value="">Select housing type</option>
              <option value="OPEN">Open House</option>
              <option value="CLOSED">Closed House</option>
              <option value="SEMI_OPEN">Semi-Open House</option>
              <option value="OTHER">Other</option>
            </select>

            <button
              type="submit"
              disabled={saving}
              style={{
                background: "#166534",
                color: "#fff",
                border: "none",
                padding: "13px 20px",
                borderRadius: 8,
                cursor: saving ? "not-allowed" : "pointer",
                fontWeight: 700,
              }}
            >
              {saving ? "Saving..." : "Add Poultry Batch"}
            </button>
          </form>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Existing Batches</h3>

        {batches.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No batches recorded yet.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 650,
              }}
            >
              <thead>
                <tr style={{ background: "#f0fdf4" }}>
                  {[
                    "Batch Name",
                    "Farm",
                    "Type",
                    "Birds",
                    "Placement",
                    "Housing",
                    "Status",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        textAlign: "left",
                        padding: 12,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td style={{ padding: 12 }}>
                      {batch.batch_name}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.farm_name || "—"}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.bird_type}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.bird_count}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.placement_date
                        ? String(batch.placement_date).slice(0, 10)
                        : "—"}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.housing_type || "—"}
                    </td>

                    <td style={{ padding: 12 }}>
                      {batch.batch_status || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}