import { useEffect, useRef } from "react";

const CYAN = "rgba(0,255,240,";
const CYAN_SOLID = "#00fff0";
const TWO_PI = Math.PI * 2;

export default function JarvisHUD() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);

      const t = performance.now() * 0.001;
      const cx = w / 2;
      const cy = h / 2;
      const unit = Math.min(w, h);

      drawScanLines(ctx, w, h, t);
      drawCornerBrackets(ctx, w, h);
      drawArcReactor(ctx, cx, cy, unit, t);
      drawRotatingRings(ctx, cx, cy, unit, t);
      drawDataReadouts(ctx, w, h, t);
      drawScanBeam(ctx, w, h, t);
      drawHexGrid(ctx, w, h);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 25 }}
    />
  );
}

function drawScanLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _t: number
) {
  ctx.strokeStyle = CYAN + "0.03)";
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const len = 60;
  const pad = 30;
  const thick = 2;

  ctx.strokeStyle = CYAN + "0.6)";
  ctx.lineWidth = thick;
  ctx.lineCap = "square";

  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];

  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + len * dx, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + len * dy);
    ctx.stroke();
  }
}

function drawArcReactor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: number,
  t: number
) {
  const baseR = unit * 0.06;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 2.5);
  grad.addColorStop(0, CYAN + "0.15)");
  grad.addColorStop(0.5, CYAN + "0.05)");
  grad.addColorStop(1, CYAN + "0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 2.5, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = CYAN + "0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = CYAN + "0.2)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 1.5, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = CYAN + "0.15)";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 2, 0, TWO_PI);
  ctx.stroke();

  const pulse = 0.5 + Math.sin(t * 3) * 0.5;
  const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 0.4);
  coreGrad.addColorStop(0, `rgba(200,255,255,${0.3 + pulse * 0.2})`);
  coreGrad.addColorStop(1, CYAN + "0)");
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.4, 0, TWO_PI);
  ctx.fill();
}

function drawRotatingRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: number,
  t: number
) {
  const r1 = unit * 0.08;
  const r2 = unit * 0.12;
  const r3 = unit * 0.17;

  drawTickRing(ctx, cx, cy, r1, 36, t * 0.5, 6, 0.35);
  drawTickRing(ctx, cx, cy, r2, 60, -t * 0.3, 4, 0.2);
  drawArcSegments(ctx, cx, cy, r3, t * 0.2, 0.15);
}

function drawTickRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  ticks: number,
  rotation: number,
  tickLen: number,
  alpha: number
) {
  ctx.strokeStyle = CYAN + `${alpha})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < ticks; i++) {
    const angle = (i / ticks) * TWO_PI + rotation;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx + cos * radius, cy + sin * radius);
    ctx.lineTo(cx + cos * (radius + tickLen), cy + sin * (radius + tickLen));
    ctx.stroke();
  }
}

function drawArcSegments(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  alpha: number
) {
  ctx.strokeStyle = CYAN + `${alpha})`;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";

  const segments = [
    [0, 0.8],
    [1.2, 2.0],
    [2.5, 3.0],
    [3.5, 4.2],
    [4.8, 5.5],
    [5.8, 6.1],
  ];
  for (const [start, end] of segments) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start + rotation, end + rotation);
    ctx.stroke();
  }
}

function drawDataReadouts(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  ctx.font = "11px 'Inter', monospace";
  ctx.textBaseline = "top";

  const now = new Date();
  const time = now.toLocaleTimeString("en-US", { hour12: false });
  const date = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
  });

  ctx.fillStyle = CYAN + "0.5)";
  ctx.textAlign = "left";
  ctx.fillText(`SYS.TIME  ${time}`, 40, 55);
  ctx.fillText(`DATE      ${date.toUpperCase()}`, 40, 72);
  ctx.fillText(`STATUS    ONLINE`, 40, 89);

  const fps = Math.round(60 + Math.sin(t * 2) * 5);
  ctx.textAlign = "right";
  ctx.fillText(`FPS  ${fps}`, w - 40, 55);
  ctx.fillText(`TRACK  ACTIVE`, w - 40, 72);
  ctx.fillText(`MODE   JARVIS`, w - 40, 89);

  ctx.fillStyle = CYAN + "0.3)";
  ctx.textAlign = "left";
  ctx.font = "10px 'Inter', monospace";
  const bottomY = h - 50;
  ctx.fillText("J.A.R.V.I.S. v4.2.1  //  STARK INDUSTRIES", 40, bottomY);

  ctx.textAlign = "right";
  ctx.fillText("HAND TRACKING  //  GPU ACCELERATED", w - 40, bottomY);
}

function drawScanBeam(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  const y = ((t * 0.15) % 1) * h;
  const grad = ctx.createLinearGradient(0, y - 30, 0, y + 30);
  grad.addColorStop(0, CYAN + "0)");
  grad.addColorStop(0.5, CYAN + "0.08)");
  grad.addColorStop(1, CYAN + "0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, y - 30, w, 60);
}

function drawHexGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  ctx.strokeStyle = CYAN + "0.04)";
  ctx.lineWidth = 0.5;

  const size = 40;
  const hStep = size * 1.5;
  const vStep = size * Math.sqrt(3);

  for (let col = 0; col * hStep < w + size; col++) {
    for (let row = 0; row * vStep < h + size; row++) {
      const x = col * hStep;
      const y = row * vStep + (col % 2 === 1 ? vStep / 2 : 0);
      drawHex(ctx, x, y, size * 0.5);
    }
  }
}

function drawHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}
