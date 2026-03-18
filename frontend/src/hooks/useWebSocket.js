import { useState, useEffect, useRef, useCallback } from 'react';

export function useWebSocket(url, onMessage) {
  const [status, setStatus] = useState('closed');
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);
  const urlRef = useRef(url);
  const onMessageRef = useRef(onMessage);

  useEffect(() => { onMessageRef.current = onMessage; }, [onMessage]);
  useEffect(() => { urlRef.current = url; }, [url]);

  const connect = useCallback(() => {
    if (!urlRef.current) return;
    try {
      setStatus('connecting');
      const ws = new WebSocket(urlRef.current);

      ws.onopen = () => {
        setStatus('open');
        console.log(`[WS] Connected: ${urlRef.current}`);
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          onMessageRef.current?.(data);
        } catch (err) {
          console.error('[WS] Parse error:', err);
        }
      };

      ws.onclose = () => {
        setStatus('closed');
        console.log('[WS] Disconnected, reconnecting in 2s...');
        reconnectTimer.current = setTimeout(connect, 2000);
      };

      ws.onerror = (err) => {
        console.error('[WS] Error:', err);
        setStatus('error');
        ws.close();
      };

      wsRef.current = ws;
    } catch (err) {
      console.error('[WS] Connection failed:', err);
      setStatus('error');
      reconnectTimer.current = setTimeout(connect, 2000);
    }
  }, []);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const disconnect = useCallback(() => {
    clearTimeout(reconnectTimer.current);
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('closed');
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);

  return { status, connect, send, disconnect };
}
