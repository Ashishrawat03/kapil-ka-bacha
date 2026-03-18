import { useState, useEffect, useRef, useCallback } from 'react';

export function useHealthCheck() {
  const [abcReady, setAbcReady] = useState(false);
  const [wordReady, setWordReady] = useState(false);
  const [wordList, setWordList] = useState([]);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('http://localhost:8000/health');
      const data = await res.json();
      setAbcReady(data.abc_ready);
      setWordReady(data.word_ready);
      if (data.word_list) setWordList(data.word_list);
      setError(null);

      if (data.abc_ready && data.word_ready) {
        clearInterval(intervalRef.current);
      }
    } catch (err) {
      setError('Cannot connect to backend');
    }
  }, []);

  useEffect(() => {
    checkHealth();
    intervalRef.current = setInterval(checkHealth, 2000);
    return () => clearInterval(intervalRef.current);
  }, [checkHealth]);

  return { abcReady, wordReady, wordList, error };
}
