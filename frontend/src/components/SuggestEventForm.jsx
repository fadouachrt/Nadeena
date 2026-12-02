
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

const EMPTY = {
  title: "",
  description: "",
  startTime: "",
  endTime: "",
  requestedBudget: "0",
};

// FastAPI returns { detail: "text" } or { detail: [ {msg: "..."} ] }
function readError(body) {
  if (!body || !body.detail) return "Something went wrong. Try again.";
  if (typeof body.detail === "string") return body.detail;
  return body.detail.map((d) => d.msg).join(". ");
}

function validate(f) {
  const errors = {};
  if (!f.title.trim()) errors.title = "Enter a title.";
  if (!f.startTime) errors.startTime = "Choose a start date and time.";
  if (!f.endTime) errors.endTime = "Choose an end date and time.";
  if (f.startTime && f.endTime && new Date(f.endTime) <= new Date(f.startTime)) {
    errors.endTime = "The end must be after the start.";
  }
  const budget = Number(f.requestedBudget);
  if (f.requestedBudget === "" || Number.isNaN(budget) || budget < 0) {
    errors.requestedBudget = "Enter a budget of 0 or more.";
  }
  return errors;
}

export default function SuggestEventForm({
  clubId,
  departmentId,
  accessToken,
  onCreated,
}) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
    setSaved(false);
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    setSaved(false);

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/clubs/${clubId}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim() || null,
          start_time: new Date(form.startTime).toISOString(),
          end_time: new Date(form.endTime).toISOString(),
          requested_budget: Number(form.requestedBudget),
          department_id: departmentId,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setServerError(readError(body));
        return;
      }
      setSaved(true);
      setForm(EMPTY);
      if (onCreated) onCreated(body);
    } catch {
      setServerError("Cannot reach the server. Check your connection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={styles.form}>
      <h2>Suggest an event</h2>

      <label style={styles.field}>
        Title
        <input value={form.title} onChange={update("title")} maxLength={200} />
        {errors.title && <span role="alert" style={styles.error}>{errors.title}</span>}
      </label>

      <label style={styles.field}>
        Description
        <textarea value={form.description} onChange={update("description")} rows={4} />
      </label>

      <label style={styles.field}>
        Starts
        <input type="datetime-local" value={form.startTime} onChange={update("startTime")} />
        {errors.startTime && <span role="alert" style={styles.error}>{errors.startTime}</span>}
      </label>

      <label style={styles.field}>
        Ends
        <input type="datetime-local" value={form.endTime} onChange={update("endTime")} />
        {errors.endTime && <span role="alert" style={styles.error}>{errors.endTime}</span>}
      </label>

      <label style={styles.field}>
        Requested budget
        <input
          type="number"
          min="0"
          step="0.01"
          value={form.requestedBudget}
          onChange={update("requestedBudget")}
        />
        {errors.requestedBudget && (
          <span role="alert" style={styles.error}>{errors.requestedBudget}</span>
        )}
      </label>

      {serverError && <p role="alert" style={styles.error}>{serverError}</p>}
      {saved && <p role="status">Event suggested. An Admin will review it.</p>}

      <button type="submit" disabled={saving}>
        {saving ? "Saving..." : "Suggest event"}
      </button>
    </form>
  );
}

// Minimal styles so it works alone. Person 3's layout/theme can replace these.
const styles = {
  form: { display: "grid", gap: "1rem", maxWidth: "32rem" },
  field: { display: "grid", gap: "0.25rem" },
  error: { color: "#b00020" },
};
