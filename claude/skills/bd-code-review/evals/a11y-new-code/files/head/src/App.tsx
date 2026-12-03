import { FilterPanel } from "./FilterPanel";

export function App({ onSearch }: { onSearch: (query: string) => Promise<number> }) {
  return (
    <main>
      <FilterPanel onSearch={onSearch} />
    </main>
  );
}
