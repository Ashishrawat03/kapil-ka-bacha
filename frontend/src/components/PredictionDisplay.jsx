export default function PredictionDisplay({ prediction, confidence, mode }) {
  const getConfidenceColor = (c) => {
    if (c >= 0.8) return 'var(--color-accent)';
    if (c >= 0.5) return 'var(--color-warning)';
    return 'var(--color-error)';
  };

  const confColor = getConfidenceColor(confidence);
  const confPercent = Math.round(confidence * 100);

  return (
    <div className="text-center">
      {prediction ? (
        <>
          <div
            className="text-7xl font-black mb-3 transition-all duration-200"
            style={{
              color: 'var(--color-accent)',
              textShadow: '0 0 30px rgba(0,255,136,0.4), 0 0 60px rgba(0,255,136,0.15)',
              letterSpacing: mode === 'word' ? '0.02em' : '0.05em'
            }}
          >
            {prediction.toUpperCase()}
          </div>

          {/* Confidence */}
          <div className="max-w-48 mx-auto">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                Confidence
              </span>
              <span className="text-xs font-bold" style={{ color: confColor }}>
                {confPercent}%
              </span>
            </div>
            <div className="confidence-bar">
              <div
                className="confidence-bar-fill"
                style={{
                  width: `${confPercent}%`,
                  background: `linear-gradient(90deg, ${confColor}88, ${confColor})`
                }}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="py-6">
          <div className="text-5xl mb-3 animate-float opacity-40">✋</div>
          <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            Show your hand to start
          </p>
        </div>
      )}
    </div>
  );
}
