import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useWebSocket } from '../hooks/useWebSocket';
import { useMediaPipe } from '../hooks/useMediaPipe';
import { useSentence } from '../hooks/useSentence';
import LoadingScreen from '../components/LoadingScreen';
import CameraPanel from '../components/CameraPanel';
import PredictionDisplay from '../components/PredictionDisplay';
import BufferProgress from '../components/BufferProgress';
import SentenceBuilder from '../components/SentenceBuilder';

export default function PeerPage() {
  const { abcReady, wordReady, error: healthError } = useHealthCheck();

  // Left panel mode
  const [leftMode, setLeftMode] = useState('word');
  const modelReady = leftMode === 'abc' ? abcReady : wordReady;

  // MediaPipe
  const mp = useMediaPipe(leftMode);

  // Sign detection state
  const [prediction, setPrediction] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [handDetected, setHandDetected] = useState(false);
  const [bufferSize, setBufferSize] = useState(0);
  const [initialized, setInitialized] = useState(false);

  // ABC logic refs
  const voteBufferRef = useRef([]);
  const frameCountRef = useRef(0);
  const noHandCountRef = useRef(0);
  const holdTimerRef = useRef(null);
  const lastAddedRef = useRef('');
  const holdLetterRef = useRef('');

  // Sentence builder (for left panel)
  const sentence = useSentence();

  // Right panel
  const [message, setMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const rightVideoRef = useRef(null);

  // Chat history
  const [chatHistory, setChatHistory] = useState([]);

  // ── WebSocket handler ──────────────────────
  const handleWSMessage = useCallback((data) => {
    if (data.error || data.cleared) return;

    if (leftMode === 'abc') {
      if (data.letter && data.confidence) {
        const buf = voteBufferRef.current;
        buf.push(data.letter);
        if (buf.length > 7) buf.shift();

        const counts = {};
        buf.forEach(l => counts[l] = (counts[l] || 0) + 1);
        const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        if (best) {
          setPrediction(best[0]);
          setConfidence(data.confidence);

          if (best[0] === holdLetterRef.current) {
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

    if (leftMode === 'word') {
      if (data.collecting) setBufferSize(data.buffer_size || 0);
      if (data.word && data.confidence) {
        setPrediction(data.word);
        setConfidence(data.confidence);
        setBufferSize(0);
        // Auto-add word to sentence
        sentence.addLetter(data.word);
        sentence.addSpace();
      }
    }
  }, [leftMode, sentence]);

  const wsUrl = leftMode === 'abc' ? 'ws://localhost:8000/ws/abc' : 'ws://localhost:8000/ws/word';
  const ws = useWebSocket(wsUrl, handleWSMessage);

  // ── MediaPipe handler ──────────────────────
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

    if (leftMode === 'abc') {
      frameCountRef.current++;
      if (frameCountRef.current % 3 !== 0) return;
      if (results.landmarks && results.landmarks[0]) {
        const lm = results.landmarks[0].flatMap(p => [p.x, p.y, p.z]);
        ws.send({ landmarks: lm });
      }
    }

    if (leftMode === 'word') {
      if (results.landmarks && results.landmarks.length > 0) {
        let left = new Array(63).fill(0);
        let right = new Array(63).fill(0);
        results.landmarks.forEach((hand, i) => {
          const label = results.handedness[i][0].categoryName;
          const floats = hand.flatMap(p => [p.x, p.y, p.z]);
          if (label === 'Left') left = floats;
          if (label === 'Right') right = floats;
        });
        ws.send({ landmarks: [...left, ...right] });
      }
    }
  }, [leftMode, ws]);

  // ── Init ──────────────────────────────────
  useEffect(() => {
    if (!modelReady || initialized) return;

    const init = async () => {
      await mp.initLandmarker(leftMode);
      await mp.startCamera();
      mp.setOnResults(handleResults);
      mp.startDetection();
      ws.connect();

      // Right panel camera
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        // Try to use a second camera, or fallback to same
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 }
        });
        if (rightVideoRef.current) {
          rightVideoRef.current.srcObject = stream;
          rightVideoRef.current.play();
        }
      } catch (err) {
        console.log('[Peer] Right camera not available');
      }

      setInitialized(true);
    };

    init();

    return () => {
      ws.disconnect();
      mp.cleanup();
      clearTimeout(holdTimerRef.current);
      if (rightVideoRef.current?.srcObject) {
        rightVideoRef.current.srcObject.getTracks().forEach(t => t.stop());
      }
    };
  }, [modelReady]);

  useEffect(() => {
    mp.setOnResults(handleResults);
  }, [handleResults, mp.setOnResults]);

  // ── Speech Recognition ─────────────────────
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.lang = 'en-US';
      recognition.onresult = (e) => {
        setMessage(e.results[0][0].transcript);
        setIsListening(false);
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognitionRef.current = recognition;
    }
    return () => recognitionRef.current?.abort();
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  // ── TTS ────────────────────────────────────
  const speak = useCallback((text) => {
    if ('speechSynthesis' in window && text.trim()) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.9;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  // ── Send message (right panel) ─────────────
  const sendMessage = () => {
    if (!message.trim()) return;
    setChatHistory(prev => [
      ...prev,
      { from: 'hearing', text: message, time: Date.now() }
    ].slice(-5));
    // Also speak it so the deaf user can see reaction
    setMessage('');
  };

  // ── Send sign sentence ─────────────────────
  const sendSignSentence = () => {
    const text = sentence.sentence.trim();
    if (!text) return;
    setChatHistory(prev => [
      ...prev,
      { from: 'signer', text, time: Date.now() }
    ].slice(-5));
    speak(text);
    sentence.clear();
  };

  // ── Loading ─────────────────────────────────
  if (!modelReady) {
    return <LoadingScreen abcReady={abcReady} wordReady={wordReady} error={healthError} />;
  }

  return (
    <div className="min-h-screen pt-16 flex" style={{ background: 'var(--color-bg)' }}>
      {/* LEFT — Sign Language User */}
      <div className="w-1/2 p-4 flex flex-col gap-3 border-r" style={{ borderColor: 'var(--color-border)' }}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🤟</span>
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Sign Language User
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                Using hand signs to communicate
              </p>
            </div>
          </div>
          <Link to="/" className="text-xs no-underline px-3 py-1.5 rounded-lg" style={{ color: 'var(--color-text-secondary)', background: 'var(--color-surface)' }}>
            ← Exit
          </Link>
        </div>

        {/* Camera */}
        <div className="flex-1 min-h-0" style={{ maxHeight: '50vh' }}>
          <CameraPanel
            videoRef={mp.videoRef}
            canvasRef={mp.canvasRef}
            handDetected={handDetected}
            mode={leftMode}
          />
        </div>

        {/* Prediction */}
        <div className="glass-card p-4">
          <PredictionDisplay prediction={prediction} confidence={confidence} mode={leftMode} />
        </div>

        {/* Word buffer */}
        {leftMode === 'word' && (
          <div className="glass-card p-3">
            <BufferProgress current={bufferSize} total={30} />
          </div>
        )}

        {/* Sentence + actions */}
        <div className="glass-card p-3">
          <SentenceBuilder
            letters={sentence.letters}
            onSpace={sentence.addSpace}
            onBackspace={sentence.backspace}
            onClear={sentence.clear}
            onSpeak={speak}
          />
          <button
            onClick={sendSignSentence}
            className="w-full mt-2 py-2 rounded-lg text-sm font-medium cursor-pointer transition-all hover:scale-[1.01]"
            style={{ background: 'rgba(0,255,136,0.15)', color: 'var(--color-accent)', border: '1px solid rgba(0,255,136,0.2)' }}
          >
            📤 Send to Chat
          </button>
        </div>

        {/* Mode toggle */}
        <button
          onClick={() => {
            ws.disconnect();
            mp.cleanup();
            setInitialized(false);
            setPrediction('');
            setConfidence(0);
            setBufferSize(0);
            voteBufferRef.current = [];
            setLeftMode(prev => prev === 'abc' ? 'word' : 'abc');
          }}
          className="py-2 rounded-lg text-xs font-medium cursor-pointer"
          style={{ background: 'var(--color-surface)', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}
        >
          🔄 Switch to {leftMode === 'abc' ? 'Word' : 'ABC'} Mode
        </button>
      </div>

      {/* RIGHT — Hearing Person */}
      <div className="w-1/2 p-4 flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className="text-xl">🎤</span>
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Hearing Person
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              Using voice/text to communicate
            </p>
          </div>
        </div>

        {/* Camera */}
        <div className="flex-1 min-h-0 camera-container" style={{ maxHeight: '40vh', borderRadius: '16px', border: '2px solid var(--color-border)', overflow: 'hidden' }}>
          <video
            ref={rightVideoRef}
            autoPlay
            playsInline
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>

        {/* Message input */}
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>💬 Message</span>
            {isListening && (
              <span className="text-xs animate-pulse" style={{ color: 'var(--color-error)' }}>
                🔴 Listening...
              </span>
            )}
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type your message..."
            rows={3}
            className="w-full p-3 rounded-xl text-sm resize-none outline-none"
            style={{
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              border: '1px solid var(--color-border)',
              fontFamily: 'inherit'
            }}
          />

          <div className="flex gap-2 mt-3">
            <button
              onClick={toggleListening}
              className="px-4 py-2.5 rounded-lg text-xs font-medium cursor-pointer transition-all hover:scale-105"
              style={{
                background: isListening ? 'rgba(255,68,68,0.15)' : 'rgba(68,136,255,0.1)',
                color: isListening ? 'var(--color-error)' : 'var(--color-info)',
                border: `1px solid ${isListening ? 'rgba(255,68,68,0.3)' : 'rgba(68,136,255,0.2)'}`
              }}
            >
              {isListening ? '⏹ Stop' : '🎤 Voice Input'}
            </button>
            <button
              onClick={sendMessage}
              className="flex-1 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all hover:scale-[1.02]"
              style={{ background: 'rgba(68,136,255,0.15)', color: 'var(--color-info)', border: '1px solid rgba(68,136,255,0.2)' }}
            >
              📤 Send
            </button>
          </div>
        </div>

        {/* Chat history */}
        <div className="glass-card p-4 flex-1 overflow-y-auto" style={{ minHeight: '120px' }}>
          <h3 className="text-xs font-medium mb-3" style={{ color: 'var(--color-text-secondary)' }}>
            💬 Chat History
          </h3>
          {chatHistory.length === 0 ? (
            <p className="text-sm text-center py-4" style={{ color: 'var(--color-text-dim)' }}>
              Start communicating...
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {chatHistory.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.from === 'signer' ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className="max-w-[80%] px-3 py-2 rounded-xl text-sm"
                    style={{
                      background: msg.from === 'signer' ? 'rgba(0,255,136,0.1)' : 'rgba(68,136,255,0.1)',
                      color: msg.from === 'signer' ? 'var(--color-accent)' : 'var(--color-info)',
                      border: `1px solid ${msg.from === 'signer' ? 'rgba(0,255,136,0.2)' : 'rgba(68,136,255,0.2)'}`,
                    }}
                  >
                    <span className="text-[10px] opacity-60 block mb-0.5">
                      {msg.from === 'signer' ? '🤟 Signer' : '🎤 Speaker'}
                    </span>
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
