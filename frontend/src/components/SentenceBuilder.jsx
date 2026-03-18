export default function SentenceBuilder({ letters, onSpace, onBackspace, onClear, onSpeak }) {
  const sentence = letters.join('');
  const words = sentence.split(' ');

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
          📝 Sentence Builder
        </span>
        <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
          {letters.length} chars
        </span>
      </div>

      {/* Letter chips */}
      <div
        className="min-h-16 p-3 rounded-xl mb-3 flex flex-wrap gap-1 items-start"
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)'
        }}
      >
        {letters.length === 0 ? (
          <span className="text-sm italic" style={{ color: 'var(--color-text-secondary)' }}>
            Start signing to build a sentence...
          </span>
        ) : (
          letters.map((l, i) => (
            <span
              key={i}
              className="inline-flex items-center justify-center rounded-md text-sm font-mono font-bold transition-all"
              style={{
                width: l === ' ' ? '16px' : '28px',
                height: '28px',
                background: l === ' ' ? 'transparent' : 'var(--color-accent)/10',
                color: 'var(--color-accent)',
                border: l === ' ' ? 'none' : '1px solid rgba(0,255,136,0.2)',
              }}
            >
              {l === ' ' ? '' : l.toUpperCase()}
            </span>
          ))
        )}
      </div>

      {/* Preview */}
      {letters.length > 0 && (
        <div className="mb-3 px-3 py-2 rounded-lg text-sm" style={{ background: 'var(--color-surface-2)', color: 'var(--color-text-primary)' }}>
          {sentence}
        </div>
      )}

      {/* Buttons */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={onSpace}
          className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105 cursor-pointer"
          style={{ background: 'var(--color-surface-3)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
        >
          ␣ Space
        </button>
        <button
          onClick={onBackspace}
          className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105 cursor-pointer"
          style={{ background: 'var(--color-surface-3)', color: 'var(--color-warning)', border: '1px solid rgba(255,136,68,0.2)' }}
        >
          ← Delete
        </button>
        <button
          onClick={onClear}
          className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105 cursor-pointer"
          style={{ background: 'rgba(255,68,68,0.1)', color: 'var(--color-error)', border: '1px solid rgba(255,68,68,0.2)' }}
        >
          🗑 Clear
        </button>
        {onSpeak && sentence.trim() && (
          <button
            onClick={() => onSpeak(sentence)}
            className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105 cursor-pointer ml-auto"
            style={{ background: 'rgba(0,255,136,0.1)', color: 'var(--color-accent)', border: '1px solid rgba(0,255,136,0.2)' }}
          >
            🔊 Speak
          </button>
        )}
      </div>
    </div>
  );
}
