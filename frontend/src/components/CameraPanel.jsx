export default function CameraPanel({ videoRef, canvasRef, handDetected, mode }) {
  return (
    <div className="relative w-full h-full">
      <div
        className="camera-container w-full h-full transition-all duration-300"
        style={{
          border: `2px solid ${handDetected ? 'var(--color-accent)' : 'var(--color-error)'}`,
          boxShadow: handDetected
            ? '0 0 30px rgba(0,255,136,0.15)'
            : '0 0 30px rgba(255,68,68,0.1)',
        }}
      >
        <video
          ref={videoRef}
          className="mirror"
          autoPlay
          playsInline
          muted
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <canvas
          ref={canvasRef}
          className="mirror"
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
        />

        {/* Hand detected indicator */}
        <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}>
          <div
            className={`w-2.5 h-2.5 rounded-full ${handDetected ? 'animate-pulse-dot' : ''}`}
            style={{ background: handDetected ? 'var(--color-accent)' : 'var(--color-error)' }}
          />
          <span className="text-xs font-medium" style={{ color: handDetected ? 'var(--color-accent)' : 'var(--color-error)' }}>
            {handDetected ? 'Hand Detected' : 'No Hand'}
          </span>
        </div>

        {/* Mode badge */}
        <div className="absolute top-4 right-4 px-3 py-1.5 rounded-full text-xs font-bold tracking-wider"
          style={{
            background: mode === 'abc' ? 'rgba(0,255,136,0.15)' : 'rgba(68,136,255,0.15)',
            color: mode === 'abc' ? 'var(--color-accent)' : 'var(--color-info)',
            border: `1px solid ${mode === 'abc' ? 'rgba(0,255,136,0.3)' : 'rgba(68,136,255,0.3)'}`
          }}>
          {mode === 'abc' ? 'ABC MODE' : 'WORD MODE'}
        </div>
      </div>
    </div>
  );
}
