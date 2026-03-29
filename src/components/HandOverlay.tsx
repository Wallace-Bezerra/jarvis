import { useEffect, useRef } from 'react';
import { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { Landmarks } from '../hooks/useHandTracking';

interface Props {
  landmarksRef: React.MutableRefObject<Landmarks>;
}

const FINGERTIP_IDS = new Set([4, 8, 12, 16, 20]);
const JOINT_IDS = new Set([0, 1, 5, 9, 13, 17]);

export default function HandOverlay({ landmarksRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const connections = HandLandmarker.HAND_CONNECTIONS;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);

      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);

      const hands = landmarksRef.current;
      if (!hands || hands.length === 0) return;

      for (const landmarks of hands) {
        drawGlowConnections(ctx, landmarks, connections, w, h);
        drawGlowPoints(ctx, landmarks, w, h);
      }
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [landmarksRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 20 }}
    />
  );
}

function toScreen(
  lm: NormalizedLandmark,
  w: number,
  h: number,
): [number, number] {
  return [(1 - lm.x) * w, lm.y * h];
}

function drawGlowPoints(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  w: number,
  h: number,
) {
  for (let i = 0; i < landmarks.length; i++) {
    const [sx, sy] = toScreen(landmarks[i], w, h);
    const isTip = FINGERTIP_IDS.has(i);
    const isJoint = JOINT_IDS.has(i);

    const radius = isTip ? 5 : isJoint ? 3.5 : 2.5;
    const glowRadius = isTip ? 18 : 10;
    const coreColor = isTip ? 'rgba(0,255,240,1)' : 'rgba(255,255,255,0.95)';
    const glowColor = isTip ? 'rgba(0,255,240,' : 'rgba(0,200,255,';

    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowRadius);
    grad.addColorStop(0, glowColor + '0.4)');
    grad.addColorStop(0.5, glowColor + '0.1)');
    grad.addColorStop(1, glowColor + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlowConnections(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  connections: { start: number; end: number }[],
  w: number,
  h: number,
) {
  ctx.lineCap = 'round';

  for (const conn of connections) {
    const a = landmarks[conn.start];
    const b = landmarks[conn.end];
    if (!a || !b) continue;
    const [ax, ay] = toScreen(a, w, h);
    const [bx, by] = toScreen(b, w, h);

    ctx.strokeStyle = 'rgba(0,255,240,0.15)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,230,255,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}
