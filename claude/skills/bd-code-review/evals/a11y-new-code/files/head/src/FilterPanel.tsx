import { useState, type FormEvent } from "react";
import "./FilterPanel.css";

const MIN_QUERY_LENGTH = 3;

export function FilterPanel({ onSearch }: { onSearch: (query: string) => Promise<number> }) {
  const [query, setQuery] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [matches, setMatches] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const tooShort = query.trim().length < MIN_QUERY_LENGTH;
    setInvalid(tooShort);
    if (!tooShort) setMatches(await onSearch(query.trim()));
  };

  return (
    <form className="filter-panel" onSubmit={submit}>
      <label htmlFor="filter-query">Search trials</label>
      <input
        id="filter-query"
        className={invalid ? "query query-invalid" : "query"}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <span onMouseEnter={() => setShowHint(true)} onMouseLeave={() => setShowHint(false)}>
        Search rules
        {showHint && <span className="hint">Use at least {MIN_QUERY_LENGTH} characters.</span>}
      </span>
      <button type="submit">Search</button>
      {matches !== null && <p>{matches} trials found</p>}
    </form>
  );
}
