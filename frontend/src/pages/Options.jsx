import { Link, useNavigate } from 'react-router-dom';

const WORD_LIST = [
  'bad', 'drink', 'food', 'go', 'hello', 'home', 'like',
  'no', 'please', 'think', 'water', 'where', 'who', 'yes'
];

export default function Options() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 pt-20 pb-12 relative">
      <div className="gradient-bg" />

      <div className="max-w-4xl w-full mx-auto animate-slide-up">
        {/* Back */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 mb-8 text-sm no-underline transition-all hover:gap-3"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          ← Back to Home
        </Link>

        <h1 className="text-4xl font-bold mb-2" style={{ color: 'var(--color-text-primary)' }}>
          Choose Your Mode
        </h1>
        <p className="text-lg mb-10" style={{ color: 'var(--color-text-secondary)' }}>
          Select how you want to communicate with signs
        </p>

        {/* Cards */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* ABC Card */}
          <button
            onClick={() => navigate('/app?mode=abc')}
            className="glass-card p-8 text-left cursor-pointer group transition-all duration-300 hover:scale-[1.02] relative overflow-hidden"
            style={{ background: 'var(--color-surface)' }}
          >
            <div className="absolute top-0 right-0 w-32 h-32 opacity-5 text-9xl pointer-events-none">
              🔤
            </div>
            
            <div className="flex items-start justify-between mb-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl"
                style={{ background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.2)' }}>
                ✋
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold"
                style={{ background: 'rgba(0,255,136,0.1)', color: 'var(--color-accent)', border: '1px solid rgba(0,255,136,0.2)' }}>
                97% Accuracy
              </span>
            </div>

            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-text-primary)' }}>
              ABC Mode
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--color-text-secondary)' }}>
              Sign letters A-Z to spell words letter by letter. Perfect for names and custom words.
            </p>

            <div className="flex items-center gap-2 text-sm font-medium transition-all group-hover:gap-3"
              style={{ color: 'var(--color-accent)' }}>
              Start ABC Mode →
            </div>
          </button>

          {/* Word Card */}
          <button
            onClick={() => navigate('/app?mode=word')}
            className="glass-card p-8 text-left cursor-pointer group transition-all duration-300 hover:scale-[1.02] relative overflow-hidden"
            style={{ background: 'var(--color-surface)' }}
          >
            <div className="absolute top-0 right-0 w-32 h-32 opacity-5 text-9xl pointer-events-none">
              💬
            </div>

            <div className="flex items-start justify-between mb-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl"
                style={{ background: 'rgba(68,136,255,0.1)', border: '1px solid rgba(68,136,255,0.2)' }}>
                💬
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold"
                style={{ background: 'rgba(68,136,255,0.1)', color: 'var(--color-info)', border: '1px solid rgba(68,136,255,0.2)' }}>
                14 Words
              </span>
            </div>

            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-text-primary)' }}>
              Word Mode
            </h2>
            <p className="text-sm mb-4" style={{ color: 'var(--color-text-secondary)' }}>
              Sign full words instantly using both hands. Great for quick phrases.
            </p>

            {/* Word list */}
            <div className="flex flex-wrap gap-1.5 mb-6">
              {WORD_LIST.map((word) => (
                <span
                  key={word}
                  className="px-2 py-0.5 rounded-md text-xs"
                  style={{ background: 'var(--color-surface-3)', color: 'var(--color-text-secondary)' }}
                >
                  {word}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 text-sm font-medium transition-all group-hover:gap-3"
              style={{ color: 'var(--color-info)' }}>
              Start Word Mode →
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
