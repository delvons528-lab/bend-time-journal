"use client";

export type SegmentOption<Value extends string> = { value: Value; label: string; disabled?: boolean };

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  label: string;
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}) {
  return <div className={`ui-segmented-control ${className}`.trim()} role="group" aria-label={label}>
    {options.map((option) => <button
      key={option.value}
      type="button"
      aria-pressed={value === option.value}
      disabled={option.disabled}
      className={value === option.value ? "is-active" : ""}
      onClick={() => onChange(option.value)}
    >{option.label}</button>)}
  </div>;
}
