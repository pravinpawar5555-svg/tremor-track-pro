import { useEffect, useRef, useState } from "react";
import { Phone } from "lucide-react";
import { useContacts } from "@/lib/contacts";
import { useTechnical, pointSensors } from "@/lib/technical";
import { callOutcomes } from "@/lib/execution-mobile";
import { type FieldActivity } from "@/lib/execution-field";
import { useData } from "@/lib/store";
import { Button, Field, Select, TextInput } from "./ui";
import { PlantTechnical } from "./PlantTechnical";

export function useConnection() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}
/** Only unsubmitted drafts live on this device; confirmed work stays in Cloud. */
export function useExecutionDraft(
  a: FieldActivity,
  setA: (a: FieldActivity) => void,
  user: string,
) {
  const key = `execution-form-draft:${user}:${a.id || `${a.engineer_id}:${a.activity_date}`}`;
  const [candidate, setCandidate] = useState<FieldActivity | null>(null);
  const [ready, setReady] = useState(false);
  const cleared = useRef(false);
  const lastValue = useRef(a);
  useEffect(() => {
    cleared.current = false;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as FieldActivity;
        if (
          parsed.engineer_id === a.engineer_id &&
          parsed.id === a.id &&
          typeof parsed.planned_work === "string"
        )
          setCandidate(parsed);
      }
    } catch {
      /* private-mode storage can be unavailable */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (lastValue.current !== a) {
      cleared.current = false;
      lastValue.current = a;
    }
    if (
      !ready ||
      candidate ||
      cleared.current ||
      (!a.planned_work.trim() && !a.actual_output.trim() && !a.customer_name.trim())
    )
      return;
    try {
      localStorage.setItem(key, JSON.stringify(a));
    } catch {
      /* storage unavailable; never pretend Cloud saved */
    }
  }, [a, key, ready, candidate]);
  const clear = () => {
    cleared.current = true;
    setCandidate(null);
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  };
  return {
    available: !!candidate,
    restore: () => {
      if (candidate) {
        setA(candidate);
        setCandidate(null);
        cleared.current = false;
      }
    },
    clear,
  };
}

export function ActivityCallFields({
  activity: a,
  onChange,
  disabled,
}: {
  activity: FieldActivity;
  onChange: (p: Partial<FieldActivity>) => void;
  disabled: boolean;
}) {
  const { contacts, error, loading, retry } = useContacts();
  const person = /^Contact: (.*)$/m.exec(a.planned_work)?.[1] || "";
  const phone = /^Phone: (.*)$/m.exec(a.planned_work)?.[1] || "";
  const outcome = /^Call outcome: (.*)$/m.exec(a.actual_output)?.[1] || "Connected";
  const setContact = (name: string, number: string) =>
    onChange({
      planned_work: [
        a.planned_work
          .replace(/^Contact: .*\n?/gm, "")
          .replace(/^Phone: .*\n?/gm, "")
          .trim(),
        name ? `Contact: ${name}` : "",
        number ? `Phone: ${number}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
  if (!["customer_call", "cold_call"].includes(a.activity_type)) return null;
  return (
    <section className="grid gap-3 rounded-xl border border-line bg-panel p-3">
      <h3 className="font-semibold">Customer call</h3>
      <p className="text-xs text-mute">
        Planned work is your call purpose. Outcome is saved with the same daily activity; calls are
        never recorded automatically.
      </p>
      {a.plant_id ? (
        <Field label="Saved customer contact">
          <Select
            aria-label="Saved call contact"
            disabled={disabled}
            value=""
            onChange={(e) => {
              const c = contacts.find((c) => c.id === e.target.value);
              if (c) setContact(c.name, c.phone || "");
            }}
          >
            <option value="">Choose a contact…</option>
            {contacts
              .filter((c) => c.plant_id === a.plant_id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.phone}
                </option>
              ))}
          </Select>
          {loading ? <p className="text-xs text-mute">Loading contacts…</p> : null}
          {error ? <Button onClick={() => void retry()}>Retry contacts</Button> : null}
        </Field>
      ) : null}
      <Field label="Contact person">
        <TextInput
          aria-label="Call contact person"
          disabled={disabled}
          value={person}
          onChange={(e) => setContact(e.target.value, phone)}
        />
      </Field>
      <Field label="Contact number">
        <TextInput
          aria-label="Call contact number"
          type="tel"
          disabled={disabled}
          value={phone}
          onChange={(e) => setContact(person, e.target.value)}
        />
      </Field>
      {phone ? (
        <a
          className="inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-signal ring-1 ring-line"
          href={`tel:${phone.replace(/[^+\d]/g, "")}`}
        >
          <Phone className="size-4" />
          Open phone dialer
        </a>
      ) : null}
      <Field label="Call outcome">
        <Select
          aria-label="Call outcome"
          disabled={disabled}
          value={outcome}
          onChange={(e) =>
            onChange({
              actual_output: [
                a.actual_output.replace(/^Call outcome: .*\n?/gm, "").trim(),
                `Call outcome: ${e.target.value}`,
              ]
                .filter(Boolean)
                .join("\n"),
            })
          }
        >
          {callOutcomes.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </Select>
      </Field>
    </section>
  );
}

export function ActivityTechnicalFields({
  activity: a,
  onChange,
  disabled,
}: {
  activity: FieldActivity;
  onChange: (p: Partial<FieldActivity>) => void;
  disabled: boolean;
}) {
  const app = useData();
  const relevant = [
    "installation",
    "sensor_replacement",
    "troubleshooting",
    "dashboard_mapping",
  ].includes(a.activity_type);
  const tech = useTechnical(relevant ? a.plant_id || "" : "");
  const [area, setArea] = useState(""),
    [machine, setMachine] = useState(""),
    [point, setPoint] = useState(""),
    [register, setRegister] = useState(false);
  useEffect(() => {
    setArea("");
    setMachine("");
    setPoint("");
  }, [a.plant_id]);
  const sensor = pointSensors(tech.data, point).current;
  if (!relevant || !a.plant_id) return null;
  const append = (label: string) => {
    if (!a.planned_work.includes(label))
      onChange({ planned_work: [a.planned_work, label].filter(Boolean).join("\n") });
  };
  return (
    <section className="grid gap-3 rounded-xl border border-line bg-panel p-3">
      <h3 className="font-semibold">Plant technical information</h3>
      {tech.loading ? (
        <p role="status">Loading technical register…</p>
      ) : tech.error ? (
        <p role="alert">
          Technical information could not be loaded.
          <Button onClick={() => void tech.refresh()}>Retry</Button>
        </p>
      ) : (
        <>
          <Field label="Area">
            <Select
              aria-label="Activity area"
              disabled={disabled}
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setMachine("");
                setPoint("");
              }}
            >
              <option value="">Select area</option>
              {tech.data.areas
                .filter((x) => x.status === "active")
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Machine">
            <Select
              aria-label="Activity machine"
              disabled={disabled || !area}
              value={machine}
              onChange={(e) => {
                setMachine(e.target.value);
                setPoint("");
              }}
            >
              <option value="">Select machine</option>
              {tech.data.machines
                .filter((x) => x.area_id === area && x.status !== "inactive")
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Measurement point">
            <Select
              aria-label="Activity measurement point"
              disabled={disabled || !machine}
              value={point}
              onChange={(e) => {
                setPoint(e.target.value);
                const p = tech.data.points.find((p) => p.id === e.target.value),
                  m = tech.data.machines.find((m) => m.id === machine),
                  ar = tech.data.areas.find((ar) => ar.id === area);
                if (p)
                  append(
                    `Technical reference: ${ar?.name} / ${m?.name} / ${p.name} [point ${p.id}]`,
                  );
              }}
            >
              <option value="">Select measurement point</option>
              {tech.data.points
                .filter((x) => x.machine_id === machine && x.status === "active")
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </Select>
          </Field>
          {sensor ? (
            <p className="text-sm">
              Existing sensor: <b>{sensor.serial_no}</b> · {sensor.status}
            </p>
          ) : point ? (
            <p className="text-sm text-mute">No current sensor recorded at this point.</p>
          ) : null}
          <Field label="Gateway (optional)">
            <Select
              aria-label="Activity gateway"
              disabled={disabled}
              value=""
              onChange={(e) => {
                const g = tech.data.gateways.find((g) => g.id === e.target.value);
                if (g) append(`Gateway reference: ${g.name} / ${g.serial_no} [gateway ${g.id}]`);
              }}
            >
              <option value="">Select gateway</option>
              {tech.data.gateways.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.serial_no}
                </option>
              ))}
            </Select>
          </Field>
          <Button onClick={() => setRegister(true)}>Open authorized Technical Register</Button>
          <p className="text-xs text-mute">
            Replacement, connectivity verification and equipment history use the existing validated
            register. Saving this activity never silently changes equipment.
          </p>
        </>
      )}
      {register ? (
        <PlantTechnical
          plant={app.plants.find((p) => p.id === a.plant_id) || null}
          onClose={() => setRegister(false)}
        />
      ) : null}
    </section>
  );
}

export function useRecordDraft<T>(
  key: string,
  value: T,
  setValue: (v: T) => void,
  changed: boolean,
) {
  const [candidate, setCandidate] = useState<T | null>(null),
    [ready, setReady] = useState(false);
  const cleared = useRef(false);
  const lastValue = useRef(value);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setCandidate(JSON.parse(raw) as T);
    } catch {
      /* private-mode storage unavailable */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (lastValue.current !== value) {
      cleared.current = false;
      lastValue.current = value;
    }
    if (!ready || candidate || cleared.current || !changed) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* preserve current form even without storage */
    }
  }, [key, value, changed, ready, candidate]);
  const clear = () => {
    cleared.current = true;
    setCandidate(null);
    try {
      localStorage.removeItem(key);
    } catch {
      /* no saved draft */
    }
  };
  return {
    available: !!candidate,
    restore: () => {
      if (candidate) {
        setValue(candidate);
        setCandidate(null);
        cleared.current = false;
      }
    },
    clear,
  };
}
