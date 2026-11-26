import { useEffect, useState } from "react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { Icon } from "./Icon";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/** Debounced search box; keeps typing snappy while limiting API calls. */
export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }: SearchInputProps) {
  const [draft, setDraft] = useState(value);
  const debounced = useDebouncedValue(draft, 300);

  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <label className={`input w-full min-w-0 border-base-300 bg-base-100 focus-within:border-primary/60 focus-within:outline-primary/25 ${className}`}>
      <Icon name="search" className="size-4 opacity-50" />
      <input type="search" value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} aria-label="Search repos" />
    </label>
  );
}
