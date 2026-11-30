interface ColorPickerProps {
  value:    string
  onChange: (color: string) => void
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#ea580c', '#ca8a04', '#16a34a', '#10b981',
  '#0d9488', '#0891b2', '#3b82f6', '#64748b',
]

export default function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLORS.map(color => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          className="w-7 h-7 rounded-lg transition-all duration-200"
          style={{
            backgroundColor: color,
            outline:         value === color ? `2px solid ${color}` : 'none',
            outlineOffset:   value === color ? '2px' : '0',
            transform:       value === color ? 'scale(1.15)' : 'scale(1)',
          }}
          title={color}
        />
      ))}
    </div>
  )
}