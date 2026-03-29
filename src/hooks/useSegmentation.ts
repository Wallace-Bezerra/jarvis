import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

/** Same major version as package.json @mediapipe/tasks-vision — avoids WASM/API drift from @latest */
const TASKS_VERSION = '0.10.34';
const WASM_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;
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
  const smallCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmenterRef = useRef<ImageSegmenter | null>(null);
  const rafRef = useRef(0);
  const lastSegTsRef = useRef(-1);
  const firstMaskDoneRef = useRef(false);
  const [maskReady, setMaskReady] = useState(false);

  useEffect(() => {
    if (!enabled) {
      firstMaskDoneRef.current = false;
      setMaskReady(false);
      lastSegTsRef.current = -1;
    }
  }, [enabled]);

  useEffect(() => {
    if (!videoReady || !videoRef.current || !enabled) return;

    let cancelled = false;
    const video = videoRef.current;
    const outCanvas = maskCanvasRef.current;

    const ensureSmall = () => {
      if (!smallCanvasRef.current) {
        smallCanvasRef.current = document.createElement('canvas');
      }
      return smallCanvasRef.current;
    };

    const openSegmenter = async (): Promise<ImageSegmenter> => {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      if (cancelled) throw new Error('cancelled');

      const tryDelegate = (delegate: 'GPU' | 'CPU') =>
        ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });

      try {
        return await tryDelegate('GPU');
      } catch {
        return await tryDelegate('CPU');
      }
    };

    (async () => {
      try {
        if (!segmenterRef.current) {
          segmenterRef.current = await openSegmenter();
          if (cancelled) {
            segmenterRef.current.close();
            segmenterRef.current = null;
            return;
          }
        }

        const run = () => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(run);
          if (video.readyState < 2) return;

          try {
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (w < 2 || h < 2) return;

            let ts = performance.now();
            if (ts <= lastSegTsRef.current) {
              ts = lastSegTsRef.current + 0.001;
            }
            lastSegTsRef.current = ts;

            const result = segmenterRef.current!.segmentForVideo(video, ts);
            const masks = result.confidenceMasks;
            if (!masks || masks.length === 0) return;

            const mask = masks[0];
            const mw = mask.width;
            const mh = mask.height;
            const floats = mask.getAsFloat32Array();
            const expected = mw * mh;
            if (floats.length < expected) return;

            const small = ensureSmall();
            if (small.width !== mw || small.height !== mh) {
              small.width = mw;
              small.height = mh;
            }
            const sctx = small.getContext('2d', { willReadFrequently: true })!;
            const img = sctx.createImageData(mw, mh);
            const d = img.data;
            for (let i = 0; i < expected; i++) {
              const v = Math.round(floats[i] * 255);
              const j = i * 4;
              d[j] = v;
              d[j + 1] = v;
              d[j + 2] = v;
              d[j + 3] = 255;
            }
            sctx.putImageData(img, 0, 0);

            if (outCanvas.width !== w || outCanvas.height !== h) {
              outCanvas.width = w;
              outCanvas.height = h;
            }
            const octx = outCanvas.getContext('2d')!;
            octx.imageSmoothingEnabled = true;
            octx.imageSmoothingQuality = 'high';
            octx.drawImage(small, 0, 0, mw, mh, 0, 0, w, h);

            if (!firstMaskDoneRef.current) {
              firstMaskDoneRef.current = true;
              setMaskReady(true);
            }
          } catch (e) {
            console.warn('[segmentation] frame', e);
          }
        };

        rafRef.current = requestAnimationFrame(run);
      } catch (e) {
        console.warn('[segmentation]', e);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [videoReady, videoRef, enabled]);

  return { maskCanvasRef, maskReady };
}
