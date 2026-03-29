import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

export function useSegmentation(
  videoRef: React.MutableRefObject<HTMLVideoElement | null>,
  videoReady: boolean,
  enabled: boolean,
) {
  const maskCanvasRef = useRef<HTMLCanvasElement>(
    document.createElement('canvas'),
  );
  const segmenterRef = useRef<ImageSegmenter | null>(null);
  const rafRef = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!videoReady || !videoRef.current || !enabled) return;

    let cancelled = false;
    const video = videoRef.current;
    const canvas = maskCanvasRef.current;

    (async () => {
      try {
        if (!segmenterRef.current) {
          const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
          if (cancelled) return;

          const segmenter = await ImageSegmenter.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
            runningMode: 'VIDEO',
            outputConfidenceMasks: true,
            outputCategoryMask: false,
          });
          if (cancelled) {
            segmenter.close();
            return;
          }
          segmenterRef.current = segmenter;
        }

        setReady(true);

        let lastTs = -1;

        const run = () => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(run);
          if (video.readyState < 2) return;

          const now = performance.now();
          if (now === lastTs) return;
          lastTs = now;

          const result = segmenterRef.current!.segmentForVideo(video, now);
          const masks = result.confidenceMasks;
          if (!masks || masks.length === 0) return;

          const mask = masks[0];
          const floats = mask.getAsFloat32Array();
          const w = video.videoWidth;
          const h = video.videoHeight;

          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          const ctx = canvas.getContext('2d')!;
          const img = ctx.createImageData(w, h);
          const d = img.data;
          for (let i = 0; i < floats.length; i++) {
            const v = Math.round(floats[i] * 255);
            const j = i * 4;
            d[j] = v;
            d[j + 1] = v;
            d[j + 2] = v;
            d[j + 3] = 255;
          }
          ctx.putImageData(img, 0, 0);

          mask.close();
        };

        rafRef.current = requestAnimationFrame(run);
      } catch {
        /* segmentation is optional, fail silently */
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [videoReady, videoRef, enabled]);

  useEffect(() => {
    if (!enabled) {
      setReady(false);
    }
  }, [enabled]);

  return { maskCanvasRef, segReady: ready };
}
