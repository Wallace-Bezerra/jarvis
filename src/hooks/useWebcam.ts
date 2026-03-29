import { useEffect, useRef, useState } from 'react';

export function useWebcam() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = document.createElement('video');
    video.setAttribute('autoplay', '');
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.muted = true;
    videoRef.current = video;

    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        video.onloadeddata = () => {
          if (!cancelled) setVideoReady(true);
        };
        video.play().catch(() => {});
      })
      .catch((err) => {
        if (!cancelled) setError(err.message ?? 'Camera access denied');
      });

    return () => {
      cancelled = true;
      const stream = video.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      videoRef.current = null;
    };
  }, []);

  return { videoRef, videoReady, error };
}
