import { useState, useCallback } from 'react';

export function useSentence() {
  const [letters, setLetters] = useState([]);

  const addLetter = useCallback((l) => {
    setLetters(prev => [...prev, l]);
  }, []);

  const addSpace = useCallback(() => {
    setLetters(prev => [...prev, ' ']);
  }, []);

  const backspace = useCallback(() => {
    setLetters(prev => prev.slice(0, -1));
  }, []);

  const clear = useCallback(() => {
    setLetters([]);
  }, []);

  const sentence = letters.join('');

  return { letters, addLetter, addSpace, backspace, clear, sentence };
}
