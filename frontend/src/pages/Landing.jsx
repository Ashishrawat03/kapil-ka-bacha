import { Link } from 'react-router-dom';

const stats = [
  { label: 'ABC Accuracy', value: '97%', icon: '🎯' },
  { label: 'Word Accuracy', value: '85%', icon: '📊' },
  { label: 'Latency', value: 'Real-time', icon: '⚡' },
  { label: 'Words', value: '14', icon: '📚' },
];

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 relative">
      <div className="gradient-bg" />

      {/* Hero */}
      <div className="text-center max-w-3xl mx-auto animate-slide-up">
        {/* Logo */}
        <div className="text-7xl mb-6 animate-float">🤟</div>

        <h1
          className="text-6xl md:text-7xl font-black mb-4 tracking-tight"
          style={{
            background: 'linear-gradient(135deg, var(--color-accent), var(--color-info))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          SignSpeak
        </h1>

        <p className="text-xl md:text-2xl mb-12 font-light" style={{ color: 'var(--color-text-secondary)' }}>
          Breaking the silence, one sign at a time
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
          <Link
            to="/options"
            className="group px-8 py-4 rounded-2xl text-lg font-bold no-underline transition-all duration-300 hover:scale-105"
            style={{
              background: 'linear-gradient(135deg, var(--color-accent), var(--color-accent-dim))',
              color: '#0a0a0f',
              boxShadow: '0 0 30px rgba(0,255,136,0.2)',
            }}
          >
            <span className="flex items-center justify-center gap-2">
              ✋ Start Signing
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </span>
          </Link>

          <Link
            to="/peer"
            className="group px-8 py-4 rounded-2xl text-lg font-bold no-underline transition-all duration-300 hover:scale-105"
            style={{
              background: 'rgba(68,136,255,0.1)',
              color: 'var(--color-info)',
              border: '2px solid rgba(68,136,255,0.3)',
              boxShadow: '0 0 30px rgba(68,136,255,0.1)',
            }}
          >
            <span className="flex items-center justify-center gap-2">
              👥 Peer Connect
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </span>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl mx-auto">
          {stats.map((s, i) => (
            <div
              key={i}
              className="glass-card p-4 text-center transition-all duration-300 hover:scale-105"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <div className="text-2xl mb-1">{s.icon}</div>
              <div className="text-2xl font-bold mb-1" style={{ color: 'var(--color-accent)' }}>
                {s.value}
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom visual hint */}
      <div className="absolute bottom-8 text-center">
        <p className="text-xs mb-2" style={{ color: 'var(--color-text-secondary)' }}>
          Powered by MediaPipe & TensorFlow
        </p>
        <div className="flex gap-2 justify-center opacity-50">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-accent)' }} />
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-info)' }} />
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-warning)' }} />
        </div>
      </div>
    </div>
  );
}
