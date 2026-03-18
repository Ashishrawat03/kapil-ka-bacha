export default function BufferProgress({ current, total }) {
  const percent = Math.round((current / total) * 100);

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
          {current < total ? '📹 Collecting frames...' : '✅ Buffer full!'}
        </span>
        <span className="text-xs font-bold" style={{ color: 'var(--color-info)' }}>
          {current}/{total}
        </span>
      </div>
      <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: 'var(--color-surface-3)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${percent}%`,
            background: current < total
              ? 'linear-gradient(90deg, #4488ff88, #4488ff)'
              : 'linear-gradient(90deg, #00ff8888, #00ff88)',
          }}
        />
      </div>
    </div>
  );
}
