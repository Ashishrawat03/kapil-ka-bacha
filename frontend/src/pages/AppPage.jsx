import { useEffect, useRef, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useWebSocket } from '../hooks/useWebSocket';
import { useMediaPipe } from '../hooks/useMediaPipe';
import { useSentence } from '../hooks/useSentence';
import LoadingScreen from '../components/LoadingScreen';
import CameraPanel from '../components/CameraPanel';
import PredictionDisplay from '../components/PredictionDisplay';
import BufferProgress from '../components/BufferProgress';
import SentenceBuilder from '../components/SentenceBuilder';

export default function AppPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mode = searchParams.get('mode') || 'abc';

  // Health
  const { abcReady, wordReady, error: healthError } = useHealthCheck();
  const modelReady = mode === 'abc' ? abcReady : wordReady;

  // MediaPipe
  const mp = useMediaPipe(mode);

  // State
  const [prediction, setPrediction] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [handDetected, setHandDetected] = useState(false);
  const [bufferSize, setBufferSize] = useState(0);
  const [wordHistory, setWordHistory] = useState([]);
  const [initialized, setInitialized] = useState(false);

  // ABC vote + hold logic
  const voteBufferRef = useRef([]);
  const frameCountRef = useRef(0);
  const noHandCountRef = useRef(0);
  const holdTimerRef = useRef(null);
  const lastAddedRef = useRef('');
  const holdLetterRef = useRef('');

  // Sentence
  const sentence = useSentence();

  // ── WebSocket message handler ──────────────────────
  const handleWSMessage = useCallback((data) => {
    if (data.error) {
      console.error('[WS] Error:', data.error);
      return;
    }
    if (data.cleared) return;

    if (mode === 'abc') {
      if (data.letter && data.confidence) {
        // Add to vote buffer
        const buf = voteBufferRef.current;
        buf.push(data.letter);
        if (buf.length > 7) buf.shift();

        // Majority vote
        const counts = {};
        buf.forEach(l => counts[l] = (counts[l] || 0) + 1);
        const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        if (best) {
          setPrediction(best[0]);
          setConfidence(data.confidence);

          // Hold logic: same letter for 1000ms → auto add
          if (best[0] === holdLetterRef.current) {
            // Timer already running
          } else {
            holdLetterRef.current = best[0];
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = setTimeout(() => {
              if (holdLetterRef.current && holdLetterRef.current !== lastAddedRef.current) {
                sentence.addLetter(holdLetterRef.current);
                lastAddedRef.current = holdLetterRef.current;
              }
            }, 1000);
          }
        }
      }
    }

    if (mode === 'word') {
      if (data.collecting) {
        setBufferSize(data.buffer_size || 0);
      }
      if (data.word && data.confidence) {
        setPrediction(data.word);
        setConfidence(data.confidence);
        setBufferSize(0);
        setWordHistory(prev => [
          { word: data.word, confidence: data.confidence, time: Date.now() },
          ...prev
        ].slice(0, 5));
      }
    }
  }, [mode, sentence]);

  // WebSocket
  const wsUrl = mode === 'abc' ? 'ws://localhost:8000/ws/abc' : 'ws://localhost:8000/ws/word';
  const ws = useWebSocket(wsUrl, handleWSMessage);

  // ── MediaPipe results handler ──────────────────────
  const handleResults = useCallback((results) => {
    if (!results) {
      setHandDetected(false);
      noHandCountRef.current++;

      if (noHandCountRef.current > 10) {
        ws.send({ mode: 'clear' });
        voteBufferRef.current = [];
        setPrediction('');
        setConfidence(0);
        clearTimeout(holdTimerRef.current);
        holdLetterRef.current = '';
        lastAddedRef.current = '';
      }
      return;
    }

    setHandDetected(true);
    noHandCountRef.current = 0;

    if (mode === 'abc') {
      frameCountRef.current++;
      if (frameCountRef.current % 3 !== 0) return;

      if (results.landmarks && results.landmarks[0]) {
        const lm = results.landmarks[0].flatMap(p => [p.x, p.y, p.z]);
        ws.send({ landmarks: lm });
      }
    }

    if (mode === 'word') {
      if (results.landmarks && results.landmarks.length > 0) {
        let left = new Array(63).fill(0);
        let right = new Array(63).fill(0);

        results.landmarks.forEach((hand, i) => {
          const label = results.handedness[i][0].categoryName;
          const floats = hand.flatMap(p => [p.x, p.y, p.z]);
          if (label === 'Left') left = floats;
          if (label === 'Right') right = floats;
        });

        const combined = [...left, ...right];
        ws.send({ landmarks: combined });
      }
    }
  }, [mode, ws]);

  // ── Initialize everything ──────────────────────────
  useEffect(() => {
    if (!modelReady || initialized) return;

    const init = async () => {
      await mp.initLandmarker(mode);
      await mp.startCamera();
      mp.setOnResults(handleResults);
      mp.startDetection();
      ws.connect();
      setInitialized(true);
    };

    init();

    return () => {
      ws.disconnect();
      mp.cleanup();
      clearTimeout(holdTimerRef.current);
    };
  }, [modelReady]);

  // Update handler ref when it changes
  useEffect(() => {
    mp.setOnResults(handleResults);
  }, [handleResults, mp.setOnResults]);

  // ── TTS ────────────────────────────────────────────
  const speak = useCallback((text) => {
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.9;
      utter.pitch = 1;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  // ── Loading Screen ─────────────────────────────────
  if (!modelReady) {
    return <LoadingScreen abcReady={abcReady} wordReady={wordReady} mode={mode} error={healthError} />;
  }

  return (
    <div className="min-h-screen pt-16 flex" style={{ background: 'var(--color-bg)' }}>
      {/* Left — Camera (60%) */}
      <div className="w-[60%] p-4">
        <div className="h-[calc(100vh-5rem)]">
          <CameraPanel
            videoRef={mp.videoRef}
            canvasRef={mp.canvasRef}
            handDetected={handDetected}
            mode={mode}
          />
        </div>
      </div>

      {/* Right — Panel (40%) */}
      <div className="w-[40%] p-4 pl-0 flex flex-col gap-4 h-[calc(100vh-5rem)] mt-1 overflow-y-auto">
        {/* Prediction */}
        <div className="glass-card p-6">
          <PredictionDisplay prediction={prediction} confidence={confidence} mode={mode} />
        </div>

        {/* ABC — Sentence */}
        {mode === 'abc' && (
          <div className="glass-card p-5">
            <SentenceBuilder
              letters={sentence.letters}
              onSpace={sentence.addSpace}
              onBackspace={sentence.backspace}
              onClear={sentence.clear}
              onSpeak={speak}
            />
          </div>
        )}

        {/* Word — Buffer + History */}
        {mode === 'word' && (
          <>
            <div className="glass-card p-5">
              <BufferProgress current={bufferSize} total={30} />
            </div>

            <div className="glass-card p-5 flex-1">
              <h3 className="text-xs font-medium mb-3" style={{ color: 'var(--color-text-secondary)' }}>
                📋 Word History
              </h3>
              {wordHistory.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  No words detected yet...
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {wordHistory.map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between px-3 py-2 rounded-lg"
                      style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
                    >
                      <span className="font-bold text-sm" style={{ color: 'var(--color-accent)' }}>
                        {item.word.toUpperCase()}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                        {Math.round(item.confidence * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Mode Toggle + Back */}
        <div className="flex gap-2">
          <button
            onClick={() => {
              ws.disconnect();
              mp.cleanup();
              setInitialized(false);
              setPrediction('');
              setConfidence(0);
              setBufferSize(0);
              voteBufferRef.current = [];
              navigate(`/app?mode=${mode === 'abc' ? 'word' : 'abc'}`);
              window.location.reload();
            }}
            className="flex-1 py-3 rounded-xl text-sm font-medium cursor-pointer transition-all hover:scale-[1.02]"
            style={{
              background: 'var(--color-surface-2)',
              color: 'var(--color-text-primary)',
              border: '1px solid var(--color-border)'
            }}
          >
            🔄 Switch to {mode === 'abc' ? 'Word' : 'ABC'} Mode
          </button>
          <button
            onClick={() => navigate('/options')}
            className="px-4 py-3 rounded-xl text-sm font-medium cursor-pointer transition-all hover:scale-[1.02]"
            style={{
              background: 'var(--color-surface)',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border)'
            }}
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}
