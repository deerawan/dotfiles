import { useState } from "react";

type ScenarioCardProps = { name: string; details: string; onSelect: () => void };

export function ScenarioCard({ name, details, onSelect }: ScenarioCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button type="button" onClick={onSelect}>{name}</button>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Details
      </button>
      {open && <p>{details}</p>}
    </section>
  );
}
