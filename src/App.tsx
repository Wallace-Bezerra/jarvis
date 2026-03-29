import { useRef, useState } from 'react';
import { useWebcam } from './hooks/useWebcam';
import { useHandTracking } from './hooks/useHandTracking';
import { useSegmentation } from './hooks/useSegmentation';
import HandOverlay from './components/HandOverlay';
import EffectsCanvas from './components/EffectsCanvas';
import JarvisHUD from './components/JarvisHUD';

function LoadingScreen({ videoReady }: { videoReady: boolean }) {
  const label = !videoReady ? 'Waiting for Camera...' : 'Loading AI Models...';
  return (
    <div className="w-full h-full bg-zinc-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-8">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full border-2 border-cyan-400/20 animate-ping" />
          <div className="absolute inset-2 rounded-full border-2 border-transparent border-t-cyan-400 animate-spin" />
          <div
            className="absolute inset-4 rounded-full border-2 border-transparent border-b-cyan-300 animate-spin"
            style={{ animationDirection: 'reverse', animationDuration: '0.8s' }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-cyan-400 animate-pulse" />
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-white/80 text-sm tracking-[0.2em] uppercase font-light">
            {label}
          </p>
          <div className="w-48 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
        </div>
      </div>
    </div>
  );
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="w-full h-full bg-zinc-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-6 text-center px-6">
        <div className="relative">
          <div className="w-20 h-20 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <svg
              className="w-9 h-9 text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
          </div>
          <div className="absolute -inset-1 rounded-2xl bg-red-500/5 blur-xl -z-10" />
        </div>
        <div className="flex flex-col items-center gap-2 max-w-sm">
          <p className="text-white/90 text-base font-medium">
            Something went wrong
          </p>
          <p className="text-white/40 text-sm leading-relaxed">{message}</p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="mt-1 px-8 py-3 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white/80 hover:text-white rounded-xl transition-all text-sm font-medium tracking-wide"
        >
          Reload Page
        </button>
      </div>
    </div>
  );
}

function ArcReactorButton({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative shrink-0"
      title="Toggle Jarvis Mode"
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        {active && (
          <div className="absolute inset-0 rounded-full bg-cyan-400/20 blur-xl animate-pulse" />
        )}
        <svg viewBox="0 0 100 100" className="w-14 h-14">
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.15)'}
            strokeWidth="1.5"
          />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.1)'}
            strokeWidth="1"
            strokeDasharray="8 4"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 50 50"
              to="360 50 50"
              dur="8s"
              repeatCount="indefinite"
            />
          </circle>
          <circle
            cx="50"
            cy="50"
            r="30"
            fill="none"
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.1)'}
            strokeWidth="1"
            strokeDasharray="4 8"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="360 50 50"
              to="0 50 50"
              dur="6s"
              repeatCount="indefinite"
            />
          </circle>
          <polygon
            points="50,30 41,55 50,48 59,55"
            fill={active ? CYAN_BTN : 'rgba(255,255,255,0.25)'}
            className="transition-all duration-300"
          />
          <circle
            cx="50"
            cy="50"
            r="18"
            fill={active ? 'rgba(0,255,240,0.08)' : 'rgba(255,255,255,0.03)'}
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.08)'}
            strokeWidth="0.8"
          />
        </svg>
      </div>
    </button>
  );
}

function SegmentButton({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative shrink-0"
      title="Segmentar pessoa (efeito azul só no fundo)"
    >
      <div className="relative w-12 h-12 flex items-center justify-center">
        {active && (
          <div className="absolute inset-0 rounded-full bg-cyan-400/20 blur-lg animate-pulse" />
        )}
        <svg viewBox="0 0 100 100" className="w-12 h-12">
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.15)'}
            strokeWidth="1.5"
          />
          <circle
            cx="50"
            cy="50"
            r="36"
            fill="none"
            stroke={active ? CYAN_BTN : 'rgba(255,255,255,0.08)'}
            strokeWidth="0.8"
            strokeDasharray="6 3"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 50 50"
              to="-360 50 50"
              dur="10s"
              repeatCount="indefinite"
            />
          </circle>
          {/* person silhouette icon */}
          <circle
            cx="50"
            cy="36"
            r="9"
            fill={active ? CYAN_BTN : 'rgba(255,255,255,0.25)'}
          />
          <path
            d="M 32 72 Q 32 52 50 52 Q 68 52 68 72"
            fill={active ? CYAN_BTN : 'rgba(255,255,255,0.25)'}
          />
        </svg>
      </div>
    </button>
  );
}

const CYAN_BTN = 'rgba(0,255,240,0.7)';

export default function App() {
  const { videoRef, videoReady, error: camError } = useWebcam();
  const {
    landmarksRef,
    boxRef,
    effectIndexRef,
    gestureRef,
    modelsReady,
    error: modelError,
  } = useHandTracking(videoRef, videoReady);

  const [jarvisMode, setJarvisMode] = useState(false);
  const jarvisRef = useRef(false);

  const [segMode, setSegMode] = useState(false);
  const { maskCanvasRef, maskReady } = useSegmentation(
    videoRef,
    videoReady,
    jarvisMode && segMode,
  );

  const error = camError || modelError;
  const loading = !error && (!videoReady || !modelsReady);
  const active = videoReady && modelsReady && !error;

  const toggleJarvis = () => {
    const next = !jarvisMode;
    setJarvisMode(next);
    jarvisRef.current = next;
    if (!next) setSegMode(false);
  };

  if (error) return <ErrorScreen message={error} />;
  if (loading) return <LoadingScreen videoReady={videoReady} />;

  return (
    <div className="w-full h-full bg-zinc-950 relative overflow-hidden">
      {active && (
        <>
          <EffectsCanvas
            videoRef={videoRef}
            boxRef={boxRef}
            effectIndexRef={effectIndexRef}
            jarvisRef={jarvisRef}
            gestureRef={gestureRef}
            segCanvasRef={maskCanvasRef}
            segEnabled={jarvisMode && segMode && maskReady}
            visible={active}
          />
          <HandOverlay landmarksRef={landmarksRef} />
          {jarvisMode && <JarvisHUD />}
          <div
            className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-row items-center gap-5 pointer-events-auto"
            style={{ zIndex: 40 }}
          >
            <ArcReactorButton active={jarvisMode} onClick={toggleJarvis} />
            {jarvisMode && (
              <SegmentButton
                active={segMode}
                onClick={() => setSegMode((v) => !v)}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
