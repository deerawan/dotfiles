import { useState } from "react";

type ScenarioCardProps = { name: string; details: string; onSelect: () => void };

export function ScenarioCard({ name, details, onSelect }: ScenarioCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <div className="card-title" onClick={onSelect}>{name}</div>
      <button type="button" aria-expanded="false" onClick={() => setOpen(!open)}>
        Details
      </button>
      {open && <p>{details}</p>}
    </section>
  );
}
