import { useEffect, useRef, useState, useCallback } from 'react';
import {
  FilesetResolver,
  HandLandmarker,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision';

const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const NUM_EFFECTS = 6;
const CLAP_THRESHOLD = 0.1;
const CLAP_COOLDOWN_MS = 1000;

export type Box = [number, number, number, number];
export type Landmarks = NormalizedLandmark[][];

export interface HandGesture {
  angle: number;
  distance: number;
  centerX: number;
  centerY: number;
  velX: number;
  velY: number;
  velAngle: number;
  active: boolean;
}

export function useHandTracking(
  videoRef: React.MutableRefObject<HTMLVideoElement | null>,
  videoReady: boolean,
) {
  const landmarksRef = useRef<Landmarks>([]);
  const boxRef = useRef<Box>([0, 0, 0, 0]);
  const effectIndexRef = useRef(0);
  const lastClapRef = useRef(0);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef(0);
  const gestureRef = useRef<HandGesture>({
    angle: 0, distance: 0,
    centerX: 0.5, centerY: 0.5,
    velX: 0, velY: 0, velAngle: 0,
    active: false,
  });
  const prevCx = useRef(0.5);
  const prevCy = useRef(0.5);
  const prevAngle = useRef(0);

  const [modelsReady, setModelsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onEffectChange = useRef<((idx: number) => void) | null>(null);

  const setOnEffectChange = useCallback((cb: (idx: number) => void) => {
    onEffectChange.current = cb;
  }, []);

  useEffect(() => {
    if (!videoReady || !videoRef.current) return;

    let cancelled = false;
    const video = videoRef.current;

    (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
        if (cancelled) return;

        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          numHands: 2,
          runningMode: 'VIDEO',
        });
        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setModelsReady(true);

        let lastTimestamp = -1;

        const detect = () => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(detect);

          if (video.readyState < 2) return;

          const now = performance.now();
          if (now === lastTimestamp) return;
          lastTimestamp = now;

          const result = landmarker.detectForVideo(video, now);
          const hands = result.landmarks;
          landmarksRef.current = hands;

          if (hands.length === 2) {
            const lm9a = hands[0][9];
            const lm9b = hands[1][9];

            const ax = 1 - lm9a.x;
            const ay = lm9a.y;
            const bx = 1 - lm9b.x;
            const by = lm9b.y;

            const cx = (ax + bx) / 2;
            const cy = (ay + by) / 2;
            const dist = Math.hypot(ax - bx, ay - by);

            const angle = Math.atan2(by - ay, bx - ax);

            if (dist < CLAP_THRESHOLD) {
              if (now - lastClapRef.current > CLAP_COOLDOWN_MS) {
                lastClapRef.current = now;
                effectIndexRef.current =
                  (effectIndexRef.current + 1) % NUM_EFFECTS;
                onEffectChange.current?.(effectIndexRef.current);
              }
              boxRef.current = [0, 0, 0, 0];
              gestureRef.current.active = false;
            } else {
              const w = dist * 1.2;
              const h = w * 0.8;
              const glY = 1 - cy;
              boxRef.current = [
                cx - w / 2,
                glY - h / 2,
                cx + w / 2,
                glY + h / 2,
              ];

              const g = gestureRef.current;
              g.velX = cx - prevCx.current;
              g.velY = cy - prevCy.current;
              let dAngle = angle - prevAngle.current;
              if (dAngle > Math.PI) dAngle -= Math.PI * 2;
              if (dAngle < -Math.PI) dAngle += Math.PI * 2;
              g.velAngle = dAngle;
              g.angle = angle;
              g.distance = dist;
              g.centerX = cx;
              g.centerY = cy;
              g.active = true;

              prevCx.current = cx;
              prevCy.current = cy;
              prevAngle.current = angle;
            }
          } else {
            boxRef.current = [0, 0, 0, 0];
            gestureRef.current.active = false;
          }
        };

        rafRef.current = requestAnimationFrame(detect);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load hand model',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [videoReady, videoRef]);

  return {
    landmarksRef,
    boxRef,
    effectIndexRef,
    gestureRef,
    modelsReady,
    error,
    setOnEffectChange,
  };
}
