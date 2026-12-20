import { useEffect, useRef } from 'react';

interface ConstellationNode {
  id: string;
  text: string;
  kind: 'title' | 'artist';
  isHero: boolean;
  heroIndex: number;
  baseX: number; // 0..1 normalized
  baseY: number; // 0..1 normalized
  depth: number; // 0.5..1.3 for parallax
  phaseX: number;
  phaseY: number;
  speedX: number;
  speedY: number;
  ampX: number;
  ampY: number;
  markerType: 'diamond' | 'star4';
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  alpha: number;
}

interface DustStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  depth: number;
  isStar: boolean;
}

interface ConstellationCanvasProps {
  title: string;
  artist: string;
  isPlaying: boolean;
  connectionDistance: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function seedFromText(text: string): number {
  let h = 4219;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) % 2147483647;
  }
  return Math.max(1, h);
}

function trimLabel(text: string, max = 28): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function buildNodes(rawTitle: string, rawArtist: string): ConstellationNode[] {
  const title = trimLabel(rawTitle || 'Unknown Track', 26);
  const artist = trimLabel(rawArtist || 'YouTube Audio', 22);
  const rand = seededRandom(seedFromText(`${title}|${artist}`));
  const nodes: ConstellationNode[] = [];

  // 1. Primary elevated hero constellation pair in upper open sky: Title + Artist
  const heroItems: Array<{ text: string; kind: 'title' | 'artist' }> = [
    { text: title, kind: 'title' },
    { text: artist, kind: 'artist' },
  ];

  heroItems.forEach((item, idx) => {
    nodes.push({
      id: `hero-${item.kind}`,
      text: item.text,
      kind: item.kind,
      isHero: true,
      heroIndex: idx,
      baseX: idx === 0 ? 0.41 : 0.61,
      baseY: 0.14,
      depth: 0.72 + idx * 0.14,
      phaseX: rand() * Math.PI * 2,
      phaseY: rand() * Math.PI * 2,
      speedX: 0.28 + rand() * 0.18,
      speedY: 0.22 + rand() * 0.16,
      ampX: 8 + rand() * 6,
      ampY: 6 + rand() * 5,
      markerType: idx === 0 ? 'star4' : 'diamond',
      offsetX: 0,
      offsetY: 0,
      x: 0,
      y: 0,
      alpha: 1,
    });
  });

  // 2. Perimeter constellation echoes using strictly the exact same Title & Artist
  const perimeterSpots: Array<{ x: number; y: number; kind: 'title' | 'artist'; alpha: number }> = [
    { x: 0.08, y: 0.22, kind: 'title', alpha: 0.34 },
    { x: 0.16, y: 0.34, kind: 'artist', alpha: 0.24 },
    { x: 0.07, y: 0.72, kind: 'artist', alpha: 0.24 },
    { x: 0.17, y: 0.76, kind: 'title', alpha: 0.22 },
    { x: 0.79, y: 0.26, kind: 'artist', alpha: 0.34 },
    { x: 0.85, y: 0.42, kind: 'title', alpha: 0.24 },
    { x: 0.78, y: 0.6, kind: 'title', alpha: 0.26 },
    { x: 0.83, y: 0.74, kind: 'artist', alpha: 0.2 },
    { x: 0.27, y: 0.83, kind: 'title', alpha: 0.22 },
    { x: 0.63, y: 0.84, kind: 'artist', alpha: 0.22 },
    { x: 0.2, y: 0.14, kind: 'artist', alpha: 0.18 },
    { x: 0.78, y: 0.14, kind: 'title', alpha: 0.18 },
  ];

  perimeterSpots.forEach((spot, i) => {
    nodes.push({
      id: `echo-${i}`,
      text: spot.kind === 'title' ? title : artist,
      kind: spot.kind,
      isHero: false,
      heroIndex: -1,
      baseX: Math.min(0.88, Math.max(0.04, spot.x + (rand() - 0.5) * 0.04)),
      baseY: Math.min(0.87, Math.max(0.11, spot.y + (rand() - 0.5) * 0.04)),
      depth: 0.48 + rand() * 0.68,
      phaseX: rand() * Math.PI * 2,
      phaseY: rand() * Math.PI * 2,
      speedX: 0.22 + rand() * 0.28,
      speedY: 0.18 + rand() * 0.24,
      ampX: 8 + rand() * 11,
      ampY: 6 + rand() * 9,
      markerType: i % 2 === 0 ? 'star4' : 'diamond',
      offsetX: 0,
      offsetY: 0,
      x: 0,
      y: 0,
      alpha: spot.alpha,
    });
  });

  return nodes;
}

function buildDustStars(count: number): DustStar[] {
  const rand = seededRandom(9001);
  const stars: DustStar[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rand(),
      y: rand(),
      size: 0.7 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      depth: 0.2 + rand() * 0.6,
      isStar: i % 9 === 0,
    });
  }
  return stars;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fillStyle: string
) {
  const inner = radius * 0.26;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const angle = (i * Math.PI) / 4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fillStyle: string
) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius * 0.72, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius * 0.72, y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

export function ConstellationCanvas({
  title,
  artist,
  isPlaying,
  connectionDistance,
}: ConstellationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodesRef = useRef<ConstellationNode[]>([]);
  const dustRef = useRef<DustStar[]>(buildDustStars(56));

  const isPlayingRef = useRef(isPlaying);
  const distanceRef = useRef(connectionDistance);

  const pointerRef = useRef({
    active: false,
    x: 0,
    y: 0,
    normX: 0,
    normY: 0,
    smoothNormX: 0,
    smoothNormY: 0,
  });

  useEffect(() => {
    nodesRef.current = buildNodes(title, artist);
  }, [title, artist]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    distanceRef.current = connectionDistance;
  }, [connectionDistance]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let rafId = 0;
    let simTime = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      pointerRef.current.active = true;
      pointerRef.current.x = px;
      pointerRef.current.y = py;
      pointerRef.current.normX = (px / Math.max(1, rect.width)) * 2 - 1;
      pointerRef.current.normY = (py / Math.max(1, rect.height)) * 2 - 1;
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.normX = 0;
      pointerRef.current.normY = 0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    const render = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const motionScale = prefersReducedMotion ? 0.18 : isPlayingRef.current ? 1 : 0.35;
      simTime += dt * motionScale;

      const p = pointerRef.current;
      p.smoothNormX += (p.normX - p.smoothNormX) * 0.055;
      p.smoothNormY += (p.normY - p.smoothNormY) * 0.055;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle distant starfield dust
      const dust = dustRef.current;
      for (let i = 0; i < dust.length; i++) {
        const s = dust[i];
        const px = s.x * width - p.smoothNormX * 14 * s.depth;
        const py = s.y * height - p.smoothNormY * 10 * s.depth;
        const twinkle = 0.22 + 0.2 * Math.sin(simTime * 1.4 + s.phase);

        if (s.isStar) {
          drawFourPointStar(ctx, px, py, s.size * 2.2, `rgba(244, 244, 248, ${twinkle * 0.7})`);
        } else {
          ctx.fillStyle = `rgba(244, 244, 248, ${twinkle * 0.6})`;
          ctx.beginPath();
          ctx.arc(px, py, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const nodes = nodesRef.current;
      const threshold = distanceRef.current;
      const thresholdSq = threshold * threshold;
      const isCompact = width < 640;

      // 2. Update positions with sine drift, parallax & pointer reaction
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        let anchorX = n.baseX * width;
        let anchorY = n.baseY * height;

        if (n.isHero) {
          const arcY = isCompact ? height * 0.19 : height * 0.145;
          const spread = isCompact ? Math.min(115, width * 0.26) : Math.min(200, width * 0.14);
          anchorX = width * 0.5 + (n.heroIndex === 0 ? -spread : spread * 0.35) - (isCompact ? 26 : 36);
          anchorY = arcY + (n.heroIndex === 0 ? -4 : 12);
        }

        const floatX = Math.sin(simTime * n.speedX + n.phaseX) * n.ampX;
        const floatY = Math.cos(simTime * n.speedY + n.phaseY) * n.ampY;

        const parallaxX = -p.smoothNormX * (n.isHero ? 14 : 24) * n.depth;
        const parallaxY = -p.smoothNormY * (n.isHero ? 8 : 16) * n.depth;

        let targetOffsetX = 0;
        let targetOffsetY = 0;

        if (p.active && !prefersReducedMotion) {
          const dx = anchorX + floatX + parallaxX - p.x;
          const dy = anchorY + floatY + parallaxY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 175) {
            if (dist < 78) {
              const push = ((78 - dist) / 78) * 18;
              targetOffsetX = (dx / dist) * push;
              targetOffsetY = (dy / dist) * push;
            } else {
              const pull = ((175 - dist) / 175) * 9;
              targetOffsetX = -(dx / dist) * pull;
              targetOffsetY = -(dy / dist) * pull;
            }
          }
        }

        n.offsetX += (targetOffsetX - n.offsetX) * 0.1;
        n.offsetY += (targetOffsetY - n.offsetY) * 0.1;

        n.x = anchorX + floatX + parallaxX + n.offsetX;
        n.y = anchorY + floatY + parallaxY + n.offsetY;
      }

      // 3. Draw delicate connecting lines
      ctx.lineCap = 'round';
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const isHeroPair = a.isHero && b.isHero;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;

          if (!isHeroPair && distSq > thresholdSq) continue;

          const dist = Math.sqrt(distSq);
          const closeness = isHeroPair
            ? Math.max(0.6, 1 - dist / Math.max(threshold * 2, 340))
            : 1 - dist / threshold;

          const involvesHero = a.isHero || b.isHero;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);

          if (isHeroPair) {
            ctx.strokeStyle = `rgba(244, 63, 94, ${0.46 + closeness * 0.34})`;
            ctx.lineWidth = 1.1;
          } else if (involvesHero) {
            ctx.strokeStyle = `rgba(225, 29, 72, ${closeness * 0.3})`;
            ctx.lineWidth = 0.75;
          } else {
            ctx.strokeStyle = `rgba(230, 230, 240, ${closeness * Math.min(a.alpha, b.alpha) * 0.65})`;
            ctx.lineWidth = 0.6;
          }

          ctx.stroke();
        }
      }

      // 4. Draw star/diamond markers and floating Title & Artist text
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const markerSize = n.isHero ? (isCompact ? 5.2 : 6) : n.alpha > 0.25 ? 3.8 : 2.8;

        if (n.isHero) {
          const glow = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, 22);
          glow.addColorStop(0, 'rgba(244, 63, 94, 0.52)');
          glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        const markerColor = n.isHero
          ? 'rgba(255, 113, 138, 0.98)'
          : `rgba(238, 238, 245, ${Math.min(0.85, n.alpha * 1.4)})`;

        if (n.markerType === 'star4') {
          drawFourPointStar(ctx, n.x, n.y, markerSize, markerColor);
        } else {
          drawDiamond(ctx, n.x, n.y, markerSize, markerColor);
        }

        const fontSize = n.isHero
          ? n.kind === 'title'
            ? isCompact
              ? 15
              : 19
            : isCompact
              ? 13
              : 15
          : isCompact
            ? 11
            : 12.5;
        const fontWeight = n.isHero && n.kind === 'title' ? 600 : n.isHero ? 500 : 400;
        ctx.font = `${fontWeight} ${fontSize}px "Noto Sans KR", "Outfit", sans-serif`;

        const textX = n.x + (n.isHero ? 12 : 8);
        if (n.isHero) {
          ctx.shadowColor = 'rgba(225, 29, 72, 0.55)';
          ctx.shadowBlur = 14;
          ctx.fillStyle =
            n.kind === 'title' ? 'rgba(255, 255, 255, 0.98)' : 'rgba(244, 210, 220, 0.92)';
        } else {
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgba(228, 228, 238, ${n.alpha})`;
        }

        ctx.fillText(n.text, textX, n.y);
        ctx.shadowBlur = 0;
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="constellation-canvas"
      data-title={title}
      data-artist={artist}
      data-connection-distance={connectionDistance}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
