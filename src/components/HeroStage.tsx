import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Product } from '../data/products';
import { createLuqaymaViewer, LuqaymaViewerController } from '../lib/viewer';
import { RotateIcon, SplashAccent } from './Icons';

interface HeroStageProps {
  product: Product;
  flavorIndex: number;
}

export const HeroStage: React.FC<HeroStageProps> = ({ product, flavorIndex }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<LuqaymaViewerController | null>(null);

  const [status, setStatus] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [hint, setHint] = useState('Click to combine · Drag to orbit');
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const controller = createLuqaymaViewer(canvas, stage, shadowRef.current, {
      onStatusChange: (next) => setStatus(next),
      onHintChange: (msg) => setHint(msg),
      onSpinChange: (on) => setSpinning(on),
    });
    viewerRef.current = controller;

    return () => {
      controller.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    viewerRef.current?.show(flavorIndex);
  }, [flavorIndex]);

  const isLive = status === 'live';
  const showFallbackImg = status === 'fallback';

  return (
    <section className="luq-gallery" aria-label="Interactive 3D pastry viewer">
      <div
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label={`${product.name} stuffed luqayma 3D model. Move cursor to tilt or drag to orbit. Click or press Space to split or combine the halves. Press Enter to replay.`}
        className={`luq-scene${isLive ? ' live' : ''}${flavorIndex % 2 === 1 ? ' reverse' : ''}`}
      >
        <div ref={shadowRef} className="luq-shadow" />
        <div className={`luq-picture${showFallbackImg ? ' floating' : ''}`}>
          <img
            src={product.thumb}
            alt={`${product.name} stuffed luqayma split open showing cream and filling`}
            draggable={false}
            className="luq-hero-img"
            style={{ visibility: showFallbackImg ? 'visible' : 'hidden' }}
          />
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="luq-canvas"
            style={{ visibility: isLive ? 'visible' : 'hidden' }}
          />
        </div>
        <SplashAccent className="luq-splash" />
        <i className="luq-sparkle luq-s1" aria-hidden="true" />
        <i className="luq-sparkle luq-s2" aria-hidden="true" />
        <i className="luq-sparkle luq-s3" aria-hidden="true" />
      </div>

      {status !== 'fallback' && (
        <div className="luq-viewer-tools">
          <button
            type="button"
            title="Replay opening animation"
            aria-label="Replay opening animation"
            onClick={() => viewerRef.current?.reset(true)}
          >
            <RotateCcw />
          </button>
          <button
            type="button"
            title="Toggle auto-rotate"
            aria-label="Toggle auto-rotate"
            aria-pressed={spinning}
            onClick={() => viewerRef.current?.toggleSpin()}
          >
            <RotateIcon />
          </button>
          <span>{hint}</span>
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => viewerRef.current?.zoomBy(-0.17)}
          >
            <Minus />
          </button>
          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => viewerRef.current?.zoomBy(0.17)}
          >
            <Plus />
          </button>
        </div>
      )}
    </section>
  );
};
