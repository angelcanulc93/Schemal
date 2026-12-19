const COLOR_PRESETS = [
  '#2563eb',
  '#525252',
  '#0284c7',
  '#16a34a',
  '#d97706',
  '#ea580c',
  '#dc2626',
  '#0d9488',
];

interface ColorSwatchesProps {
  value: string;
  onChange: (color: string) => void;
  colors?: string[];
}

export function ColorSwatches({ value, onChange, colors = COLOR_PRESETS }: ColorSwatchesProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={`h-5 w-5 rounded-full border transition-transform ${
            value === c
              ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
              : 'border-transparent hover:scale-105'
          }`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
