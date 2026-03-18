export default function LoadingScreen({ abcReady, wordReady, mode, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
      <div className="gradient-bg" />
      <div className="text-center animate-slide-up">
        {/* Spinner */}
        <div className="relative w-24 h-24 mx-auto mb-8">
          <div
            className="absolute inset-0 rounded-full animate-spin-slow"
            style={{
              border: '3px solid var(--color-surface-3)',
              borderTopColor: 'var(--color-accent)',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-3xl">
            🤟
          </div>
        </div>

        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-text-primary)' }}>
          Loading Models...
        </h2>
        <p className="text-sm mb-8" style={{ color: 'var(--color-text-secondary)' }}>
          Preparing the AI for sign language recognition
        </p>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-lg text-sm" style={{ background: 'rgba(255,68,68,0.1)', color: 'var(--color-error)' }}>
            ⚠️ {error} — retrying...
          </div>
        )}

        {/* Status indicators */}
        <div className="flex flex-col gap-3 max-w-xs mx-auto">
          <StatusRow label="ABC Model" ready={abcReady} needed={!mode || mode === 'abc'} />
          <StatusRow label="Word Model" ready={wordReady} needed={!mode || mode === 'word'} />
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, ready, needed }) {
  return (
    <div
      className="flex items-center justify-between px-4 py-3 rounded-xl"
      style={{
        background: 'var(--color-surface)',
        border: `1px solid ${ready ? 'rgba(0,255,136,0.2)' : 'var(--color-border)'}`,
        opacity: needed ? 1 : 0.5
      }}
    >
      <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
        {label}
      </span>
      <span className="text-sm">
        {ready ? (
          <span style={{ color: 'var(--color-accent)' }}>✅ Ready</span>
        ) : (
          <span className="animate-pulse" style={{ color: 'var(--color-warning)' }}>⏳ Loading</span>
        )}
      </span>
    </div>
  );
}
