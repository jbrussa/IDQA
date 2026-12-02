import { useMemo, useState } from "react";
import { ChevronIcon, SearchIcon, TableIcon } from "./Icons";

// Agrupa los tipos SQL en familias para colorearlos
const typeFamily = (type = "") => {
  const t = type.toUpperCase();
  if (/INT|NUMERIC|DECIMAL|REAL|FLOAT|DOUBLE/.test(t)) return "number";
  if (/CHAR|TEXT|CLOB/.test(t)) return "text";
  if (/DATE|TIME/.test(t)) return "date";
  if (/BLOB/.test(t)) return "blob";
  return "other";
};

const SchemaPanel = ({ schema }) => {
  const [filter, setFilter] = useState("");

  const tables = useMemo(() => {
    const entries = Object.entries(schema || {});
    const q = filter.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      ([name, cols]) =>
        name.toLowerCase().includes(q) ||
        cols.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [schema, filter]);

  if (!schema) {
    return (
      <div className="schema-empty">
        <span className="spinner" /> Loading schema…
      </div>
    );
  }

  return (
    <div className="schema">
      <label className="search">
        <SearchIcon size={16} />
        <input
          placeholder="Search tables or columns"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>

      <div className="schema__list">
        {tables.length === 0 && (
          <p className="schema-empty">No matches for “{filter}”.</p>
        )}
        {tables.map(([name, columns]) => (
          <details className="table-card" key={name} open={!!filter.trim()}>
            <summary>
              <ChevronIcon size={14} className="table-card__chevron" />
              <TableIcon size={15} />
              <span className="table-card__name">{name}</span>
              <span className="table-card__count">{columns.length}</span>
            </summary>
            <ul className="columns">
              {columns.map((col) => (
                <li key={col.name}>
                  <span>{col.name}</span>
                  <span className={`type type--${typeFamily(col.type)}`}>
                    {col.type || "ANY"}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
};

export default SchemaPanel;
