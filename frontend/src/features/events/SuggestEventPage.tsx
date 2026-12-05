import { useState } from "react";
import type { FormEvent } from "react";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { Field } from "../../shared/ui/Field";
import { Input } from "../../shared/ui/Input";
import { useToast } from "../../shared/ui/useToast";
import { suggestEvent } from "./api";

interface FormState {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  requestedBudget: string;
}

const EMPTY: FormState = {
  title: "",
  description: "",
  startTime: "",
  endTime: "",
  requestedBudget: "0",
};

type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const errors: Errors = {};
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

/**
 * P2-03 - Suggest-event form. A Department Leader submits title, description,
 * dates and requested budget. The API saves it with the status "suggested".
 */
export default function SuggestEventPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const toast = useToast();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set =
    (field: keyof FormState) =>
    (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  if (account.role !== "department_leader" || !account.department_id) {
    return (
      <section>
        <h1>Suggest an event</h1>
        <p>Only Department Leaders can suggest events.</p>
      </section>
    );
  }
  const departmentId = account.department_id;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await suggestEvent(account.club_id, {
        title: form.title.trim(),
        description: form.description.trim() || null,
        start_time: new Date(form.startTime).toISOString(),
        end_time: new Date(form.endTime).toISOString(),
        requested_budget: Number(form.requestedBudget),
        department_id: departmentId,
      });
      toast.success("Event suggested. An Admin will review it.");
      setForm(EMPTY);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not suggest the event.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h1>Suggest an event</h1>

      <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "1rem", maxWidth: "32rem" }}>
        <Input
          label="Title"
          required
          maxLength={200}
          value={form.title}
          onChange={set("title")}
          error={errors.title}
        />

        <Field id="event-description" label="Description" hint="Optional.">
          <textarea
            id="event-description"
            className="ui-input"
            rows={4}
            value={form.description}
            onChange={set("description")}
          />
        </Field>

        <Input
          label="Starts"
          type="datetime-local"
          required
          value={form.startTime}
          onChange={set("startTime")}
          error={errors.startTime}
        />

        <Input
          label="Ends"
          type="datetime-local"
          required
          value={form.endTime}
          onChange={set("endTime")}
          error={errors.endTime}
        />

        <Input
          label="Requested budget"
          type="number"
          min="0"
          step="0.01"
          required
          value={form.requestedBudget}
          onChange={set("requestedBudget")}
          error={errors.requestedBudget}
        />

        <div>
          <Button type="submit" loading={saving}>
            Suggest event
          </Button>
        </div>
      </form>
    </section>
  );
}