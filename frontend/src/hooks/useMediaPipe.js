import { useRef, useCallback, useEffect, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17]
];

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export function useMediaPipe(mode = 'abc') {
  const landmarkerRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastTimeRef = useRef(-1);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const onResultsRef = useRef(null);

  const setOnResults = useCallback((fn) => {
    onResultsRef.current = fn;
  }, []);

  const drawSkeleton = useCallback((canvas, landmarks) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    for (const hand of landmarks) {
      // Draw connections
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 2;
      for (const [i, j] of HAND_CONNECTIONS) {
        const a = hand[i], b = hand[j];
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }

      // Draw dots
      ctx.fillStyle = '#4488ff';
      for (const pt of hand) {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }, []);

  const initLandmarker = useCallback(async (currentMode) => {
    if (loading) return;
    setLoading(true);
    setReady(false);

    try {
      // Import from installed npm package instead of CDN


      const wasmFiles = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm'
      );

      const isWord = currentMode === 'word';

      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }

      const landmarker = await HandLandmarker.createFromOptions(wasmFiles, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: isWord ? 2 : 1,
        minHandDetectionConfidence: isWord ? 0.5 : 0.6,
        minHandPresenceConfidence: isWord ? 0.5 : 0.6,
        minTrackingConfidence: isWord ? 0.5 : 0.6
      });

      landmarkerRef.current = landmarker;
      setReady(true);
      console.log(`[MediaPipe] HandLandmarker ready (${currentMode} mode)`);
    } catch (err) {
      console.error('[MediaPipe] Init error:', err);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      console.error('[Camera] Error:', err);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
  }, []);

  const startDetection = useCallback(() => {
    const detect = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;

      if (!video || !landmarker || video.readyState < 2) {
        animFrameRef.current = requestAnimationFrame(detect);
        return;
      }

      const timestamp = performance.now();
      if (timestamp === lastTimeRef.current) {
        animFrameRef.current = requestAnimationFrame(detect);
        return;
      }
      lastTimeRef.current = timestamp;

      try {
        const results = landmarker.detectForVideo(video, timestamp);

        if (canvas) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        if (results.landmarks && results.landmarks.length > 0) {
          drawSkeleton(canvas, results.landmarks);
          onResultsRef.current?.(results);
        } else {
          if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
          onResultsRef.current?.(null);
        }
      } catch (err) {
        // Silently handle detection errors (happens on frame skip)
      }

      animFrameRef.current = requestAnimationFrame(detect);
    };

    detect();
  }, [drawSkeleton]);

  const stopDetection = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    stopDetection();
    stopCamera();
    if (landmarkerRef.current) {
      landmarkerRef.current.close();
      landmarkerRef.current = null;
    }
    setReady(false);
  }, [stopDetection, stopCamera]);

  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  return {
    videoRef,
    canvasRef,
    ready,
    loading,
    initLandmarker,
    startCamera,
    stopCamera,
    startDetection,
    stopDetection,
    setOnResults,
    cleanup
  };
}
