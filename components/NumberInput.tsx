"use client";
import { useState } from "react";
import { formatNumberInput, parseNumberInput } from "@/lib/format";

interface Props {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
}

/**
 * Text input for money and quantities that shows thousand separators
 * (1.500.000) while still storing a plain number.
 */
export default function NumberInput({ value, onChange, className, placeholder, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder ?? "0"}
      aria-label={rest["aria-label"]}
      className={className}
      value={draft ?? formatNumberInput(value)}
      onFocus={(e) => {
        setDraft(formatNumberInput(value));
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => {
        const text = e.target.value;
        const parsed = parseNumberInput(text);
        // Re-group digits while typing, but leave a trailing comma alone so decimals can be entered.
        const endsWithDecimal = /,\d{0,2}$/.test(text);
        setDraft(endsWithDecimal ? text.replace(/[^\d.,]/g, "") : formatNumberInput(parsed));
        onChange(parsed);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
