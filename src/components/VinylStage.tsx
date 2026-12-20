import { useState, type PointerEvent } from 'react';
import { CoverArt } from './CoverArt';
import type { Track, VinylPhase } from '../types';
import { shouldTonearmEngage } from '../utils/vinylMachine';

interface VinylStageProps {
  track: Track;
  vinylPhase: VinylPhase;
  isPlaying: boolean;
  isSwapping: boolean;
  cleanMode: boolean;
  filingPulseKey?: number;
  onTogglePlay: () => void;
}

export function VinylStage({
  track,
  vinylPhase,
  isPlaying,
  isSwapping,
  cleanMode,
  filingPulseKey = 0,
  onTogglePlay,
}: VinylStageProps) {
  const tonearmEngaged = shouldTonearmEngage(vinylPhase, isPlaying) && !isSwapping;
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Gentle interactive 3D camera parallax over the turntable deck
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((-ny * 8).toFixed(2)),
      y: Number((nx * 10).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  // Disc horizontal shift inside the stage container (exact math):
  // Jacket occupies left 0%..50% (center 25%)
  // Platter occupies right 50%..100% (center 75%)
  // Disc width is 46%, anchored at left: 2% (so base center is 25%).
  // Translating by 108.7% of disc width shifts center by 50% -> EXACTLY 75% (platter spindle!).
  const discStateClasses = isSwapping
    ? 'translate-x-[2%] scale-[0.92] opacity-0'
    : vinylPhase === 'idle'
      ? 'translate-x-[2%] scale-[0.94]'
      : vinylPhase === 'ejecting'
        ? 'translate-x-[68%] scale-[0.98]'
        : 'translate-x-[108.7%] scale-100';

  const platterVisible = vinylPhase === 'spinning' || vinylPhase === 'ejecting';

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center pt-10 select-none transition-transform duration-700 ease-out md:pt-12 ${
        cleanMode ? 'scale-[1.03]' : ''
      }`}
      data-testid="vinyl-stage"
      data-vinyl-phase={vinylPhase}
      data-playing={isPlaying ? 'true' : 'false'}
      data-stage-mode="3d"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Subtle atmospheric crimson halo behind the 3D turntable */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-1000 ${
          isPlaying
            ? 'h-[360px] w-[360px] bg-[#E11D48]/14 blur-[95px] md:h-[540px] md:w-[540px] opacity-100'
            : 'h-[260px] w-[260px] bg-[#E11D48]/6 blur-[80px] md:h-[380px] md:w-[380px] opacity-65'
        }`}
      />

      {/* 3D Perspective Viewport */}
      <div className="relative flex w-full max-w-[340px] items-center justify-center sm:max-w-[460px] md:max-w-[580px] lg:max-w-[620px] [perspective:1250px]">
        {/* Ground contact shadow under sleeve & 3D turntable deck */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-7 left-[2%] right-[-4%] h-14 rounded-[100%] bg-black/85 blur-[24px] transition-transform duration-500 ease-out"
          style={{
            transform: `translate3d(${tilt.y * -1.4}px, 8px, 0) scaleX(${isPlaying ? 1.03 : 0.99})`,
          }}
        />

        {/* Tilted 3D Unified Turntable + Album Sleeve Assembly */}
        <div
          className="relative flex w-full aspect-[2/1] items-center justify-start transition-transform duration-300 ease-out [transform-style:preserve-3d]"
          style={{
            transform: `rotateX(${22 + tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          {/* ================= RIGHT 3D TURNTABLE PLINTH CHASSIS ================= */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-[5%] top-[1%] z-0 h-[98%] w-[57%] transition-opacity duration-500 [transform-style:preserve-3d] ${
              platterVisible ? 'opacity-100' : 'opacity-85'
            }`}
          >
            {/* Isolation rubber/metal feet peeking beneath the plinth front corners */}
            <div className="absolute -bottom-[28px] left-[10%] h-[14px] w-[14%] rounded-b-md border-x border-b border-white/10 bg-gradient-to-b from-[#2b2b34] via-[#131318] to-[#050507] shadow-[0_8px_16px_rgba(0,0,0,0.9)]" />
            <div className="absolute -bottom-[28px] right-[10%] h-[14px] w-[14%] rounded-b-md border-x border-b border-white/10 bg-gradient-to-b from-[#2b2b34] via-[#131318] to-[#050507] shadow-[0_8px_16px_rgba(0,0,0,0.9)]" />

            {/* Extruded 3D plinth front thickness skirt wall */}
            <div className="absolute inset-x-0 -bottom-[19px] h-[22px] rounded-b-[12px] border-x border-b border-white/[0.12] bg-gradient-to-b from-[#2F2F3A] via-[#18181F] to-[#0B0B0F] shadow-[0_20px_36px_rgba(0,0,0,0.95)]">
              {/* Brushed aluminum specular lip highlight */}
              <div className="absolute inset-x-3 top-[1px] h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
              {/* Recessed front chassis seam */}
              <div className="absolute inset-x-5 bottom-[5px] h-[1px] bg-black/75" />
              {/* Minimalist front-edge power strobe indicator */}
              <div
                className={`absolute bottom-[6px] left-5 h-1.5 w-3 rounded-full transition-all duration-500 ${
                  isPlaying
                    ? 'bg-[#E11D48] shadow-[0_0_10px_#E11D48]'
                    : 'bg-zinc-600/60'
                }`}
              />
            </div>

            {/* Right-side beveled plinth wall depth accent */}
            <div className="absolute -right-[7px] bottom-[-14px] top-[6px] w-[8px] rounded-r-[8px] border-y border-r border-white/[0.08] bg-gradient-to-r from-[#22222B] to-[#0A0A0E]" />

            {/* Top Deck Plate (anodized dark gunmetal + subtle walnut sheen) */}
            <div className="relative h-full w-full rounded-[12px] border border-white/[0.14] bg-[linear-gradient(145deg,#282832_0%,#15151C_46%,#0B0B0F_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-8px_22px_rgba(0,0,0,0.65)]">
              {/* Subtle deck brushed metallic sheen */}
              <div className="absolute inset-0 rounded-[12px] bg-[linear-gradient(115deg,rgba(255,255,255,0.06)_0%,transparent_38%,transparent_72%,rgba(225,29,72,0.04)_100%)]" />
              {/* Recessed platter well shadow */}
              <div className="absolute left-[4%] top-1/2 aspect-square w-[84%] -translate-y-1/2 rounded-full bg-[#060608]/80 shadow-[inset_0_6px_18px_rgba(0,0,0,0.95)]" />

              {/* Machined deck start/stop hardware button (front-left corner) */}
              <div className="absolute bottom-[8%] left-[7%] flex items-center gap-2">
                <div
                  className={`flex h-5 w-7 items-center justify-center rounded-[4px] border border-white/15 bg-gradient-to-b from-zinc-700 to-zinc-900 shadow-[0_3px_0_#09090c,0_5px_10px_rgba(0,0,0,0.85)] ${
                    isPlaying ? 'translate-y-[1px] border-[#E11D48]/55' : ''
                  }`}
                >
                  <div
                    className={`h-1 w-2.5 rounded-full transition-all duration-300 ${
                      isPlaying
                        ? 'bg-[#E11D48] shadow-[0_0_6px_#E11D48]'
                        : 'bg-zinc-400/50'
                    }`}
                  />
                </div>
              </div>

              {/* Tiny anodized pitch slider track (right edge) */}
              <div className="absolute bottom-[10%] right-[5.5%] flex h-[28%] w-2.5 flex-col items-center justify-center rounded-full border border-white/[0.08] bg-[#09090C] shadow-inner">
                <div className="h-[68%] w-px bg-white/15" />
                <div className="absolute top-[42%] h-2 w-3.5 rounded-[2px] border border-white/25 bg-gradient-to-b from-zinc-300 to-zinc-600 shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
              </div>

              {/* Rear-left tiny crimson/amber strobe dot */}
              <div
                className={`absolute left-[8%] top-[8%] h-2 w-2 rounded-full border border-white/20 transition-all duration-500 ${
                  isPlaying
                    ? 'bg-[#FB7185] shadow-[0_0_10px_#E11D48]'
                    : 'bg-zinc-700'
                }`}
              />
            </div>
          </div>

          {/* ================= 3D EXTRUDED PLATTER (centered at x=75%) ================= */}
          <div
            className={`pointer-events-none absolute right-0 top-1/2 z-[2] aspect-square w-[50%] -translate-y-1/2 transition-all duration-700 ease-out [transform-style:preserve-3d] ${
              platterVisible ? 'opacity-100 scale-100' : 'opacity-70 scale-[0.985]'
            }`}
          >
            {/* Extruded metallic platter thickness cylinder skirt */}
            <div className="absolute inset-0 translate-y-[7px] rounded-full border-b border-white/10 bg-gradient-to-b from-[#494957] via-[#1C1C23] to-[#08080A] shadow-[0_14px_26px_rgba(0,0,0,0.95)]" />
            <div className="absolute inset-[1%] translate-y-[3.5px] rounded-full bg-gradient-to-r from-[#2D2D37] via-[#5A5A6A] to-[#23232B]" />

            {/* Top Platter Face */}
            <div className="relative h-full w-full rounded-full border border-white/[0.16] bg-[#0B0B0F] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]">
              {/* Cast aluminum outer strobe dot ring */}
              <div className="absolute inset-[2.2%] rounded-full border-[2px] border-dashed border-zinc-300/30" />
              {/* Beveled metallic ring */}
              <div className="absolute inset-[4.8%] rounded-full border border-white/[0.12] bg-gradient-to-br from-[#23232B] via-[#0F0F14] to-[#060608]" />
              {/* Inner velvet rubber mat */}
              <div className="absolute inset-[7%] rounded-full bg-gradient-to-br from-[#14141A] via-[#0A0A0E] to-[#050507] shadow-[inset_0_4px_12px_rgba(0,0,0,0.95)]" />
              {/* Soft crimson rim glow under spinning LP */}
              <div
                className={`absolute inset-[5.5%] rounded-full transition-opacity duration-700 ${
                  isPlaying
                    ? 'opacity-100 shadow-[0_0_28px_rgba(225,29,72,0.28)]'
                    : 'opacity-0'
                }`}
              />
              {/* 3D Machined Steel Center Spindle Pin */}
              <div className="absolute left-1/2 top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-gradient-to-b from-zinc-100 via-zinc-400 to-zinc-700 shadow-[0_4px_6px_rgba(0,0,0,0.95)]" />
            </div>
          </div>

          {/* ================= 3D EJECTING / SPINNING VINYL LP DISC ================= */}
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '일시정지' : '재생'}
            className={`group vinyl-transition absolute left-[2%] top-1/2 z-10 aspect-square w-[46%] -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48] transition-all duration-[620ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${discStateClasses}`}
          >
            {/* Subtle vinyl disc edge rim thickness shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 translate-y-[2.5px] rounded-full bg-[#1C1C23] shadow-[0_14px_30px_rgba(0,0,0,0.9)]"
            />
            {/* Rotating disc surface — paused keeps exact rotation angle */}
            <div
              className={`relative h-full w-full rounded-full shadow-[0_18px_45px_rgba(0,0,0,0.85)] ${
                isPlaying && vinylPhase === 'spinning'
                  ? 'vinyl-record-spinning'
                  : 'vinyl-record-paused'
              }`}
              style={{
                background:
                  'radial-gradient(circle at center, #08080a 0%, #08080a 26%, #141418 26.5%, #0c0c0f 30%, #17171c 34%, #0b0b0e 42%, #16161b 50%, #0a0a0d 58%, #15151a 68%, #0b0b0e 78%, #18181f 88%, #0a0a0c 96%, #343440 100%)',
              }}
            >
              {/* Conical specular groove reflection */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full opacity-42 mix-blend-screen"
                style={{
                  background:
                    'conic-gradient(from 40deg, transparent 0deg, rgba(255,255,255,0.28) 28deg, transparent 62deg, transparent 180deg, rgba(255,255,255,0.22) 210deg, transparent 248deg, transparent 360deg)',
                }}
              />

              {/* Fine groove rings */}
              <div
                aria-hidden="true"
                className="absolute inset-[7%] rounded-full border border-white/[0.045]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-[14%] rounded-full border border-white/[0.05]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-[22%] rounded-full border border-white/[0.045]"
              />

              {/* Album Cover Center Label */}
              <div className="absolute left-1/2 top-1/2 h-[35%] w-[35%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-[3px] border-[#0a0a0d] shadow-md">
                <CoverArt
                  src={track.coverUrl}
                  alt={`${track.title} LP 레이블`}
                  cropScale={track.coverCropScale}
                  titleFallback={track.title}
                />
                {/* Tiny crimson rim inside center label */}
                <div className="pointer-events-none absolute inset-0 rounded-full border border-[#E11D48]/35" />
              </div>

              {/* Center Spindle Hole */}
              <div className="absolute left-1/2 top-1/2 h-[5%] w-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-zinc-300/65 bg-[#060608] shadow-inner" />
            </div>
          </button>

          {/* ================= LEFT 3D ALBUM COVER JACKET / SLEEVE ================= */}
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={`${track.title} 앨범 커버 — ${isPlaying ? '일시정지' : '재생'}`}
            className={`group relative z-20 aspect-square w-[50%] cursor-pointer rounded-[6px] bg-[#0e0e12] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48] [transform-style:preserve-3d] ${
              isSwapping ? 'opacity-30 scale-[0.96] -translate-x-2' : 'opacity-100 scale-100'
            }`}
          >
            {/* 3D Cardboard Sleeve Bottom Thickness Edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[1px] -bottom-[9px] h-[10px] rounded-b-[5px] border-x border-b border-white/[0.1] bg-gradient-to-b from-[#2E2E36] via-[#17171C] to-[#08080A] shadow-[0_14px_26px_rgba(0,0,0,0.88)]"
            />
            {/* 3D Cardboard Sleeve Spine Left Edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[5px] bottom-[-6px] top-[2px] w-[6px] rounded-l-[4px] border-y border-l border-white/[0.08] bg-gradient-to-r from-[#0C0C10] via-[#272730] to-[#131318]"
            />
            {/* Cover Artwork Surface */}
            <div className="relative h-full w-full overflow-hidden rounded-[6px] border border-white/[0.14] shadow-[0_24px_60px_rgba(0,0,0,0.82)]">
              <CoverArt
                src={track.coverUrl}
                alt={`${track.title} 앨범 커버`}
                cropScale={track.coverCropScale}
                titleFallback={track.title}
              />
              {/* Subtle analog sleeve texture & spine fold highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-black/35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-[3.5%] w-px bg-white/[0.14]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6px] ring-1 ring-inset ring-white/[0.1]"
              />
            </div>
          </button>

          {/* Brief filing sleeve copy gliding left into the paper replay box on pause */}
          {filingPulseKey > 0 ? (
            <div
              key={filingPulseKey}
              aria-hidden="true"
              className="animate-sleeve-file-left pointer-events-none absolute left-0 top-0 z-40 aspect-square w-[50%] overflow-hidden rounded-[6px] border border-[#C8B294]/45 bg-[#18130F] shadow-[0_20px_50px_rgba(0,0,0,0.8)]"
            >
              <CoverArt
                src={track.coverUrl}
                alt=""
                cropScale={track.coverCropScale}
                titleFallback={track.title}
              />
              <div className="absolute inset-0 ring-1 ring-inset ring-white/15" />
            </div>
          ) : null}

          {/* ================= 3D MACHINED TURNTABLE TONEARM ASSEMBLY ================= */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-[3.5%] top-[3%] z-30 h-[78%] w-[20%] transition-opacity duration-500 [transform-style:preserve-3d] ${
              platterVisible ? 'opacity-100' : 'opacity-70'
            }`}
          >
            {/* Raised 3D Gimbal Tower Base Shadow */}
            <div className="absolute right-[4%] top-[3%] h-10 w-10 translate-y-[4px] -translate-y-1/4 rounded-full bg-black/80 blur-[3px] md:h-12 md:w-12" />

            {/* Multi-layer Raised 3D Pivot Gimbal Mount */}
            <div className="absolute right-[6%] top-[2%] h-10 w-10 -translate-y-1/4 rounded-full border border-white/20 bg-gradient-to-b from-[#494957] via-[#1C1C24] to-[#0A0A0D] shadow-[0_6px_0_#101015,0_14px_24px_rgba(0,0,0,0.9)] md:h-12 md:w-12">
              {/* Outer bearing ring */}
              <div className="absolute inset-[14%] rounded-full border border-white/20 bg-gradient-to-br from-zinc-500 via-zinc-800 to-black" />
              {/* Elevated center turret cap */}
              <div className="absolute inset-[30%] rounded-full border border-white/30 bg-gradient-to-b from-zinc-200 via-zinc-500 to-zinc-800 shadow-inner" />
            </div>

            {/* Cast Shadow Arm on Platter/LP Surface */}
            <div
              className="vinyl-transition absolute right-[25%] top-[9%] h-[82%] w-[5px] origin-top rounded-full bg-black/65 blur-[2.5px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: tonearmEngaged
                  ? 'translate3d(4px, 10px, 0) rotate(24deg)'
                  : 'translate3d(3px, 8px, 0) rotate(-6deg)',
              }}
            />

            {/* Rotating Brushed Steel Arm Wand */}
            <div
              className="vinyl-transition absolute right-[25%] top-[8%] h-[82%] w-[4.5px] origin-top rounded-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: tonearmEngaged
                  ? 'translateZ(18px) rotate(24deg)'
                  : 'translateZ(18px) rotate(-6deg)',
              }}
            >
              {/* Cylindrical Counterweight Barrel */}
              <div className="absolute -top-5 left-1/2 h-5 w-4 -translate-x-1/2 rounded-[3px] border border-white/20 bg-gradient-to-r from-zinc-700 via-zinc-300 to-zinc-800 shadow-[0_4px_10px_rgba(0,0,0,0.85)]">
                <div className="absolute inset-x-0 top-1/2 h-px bg-black/40" />
              </div>
              {/* Brushed chrome arm tube */}
              <div className="h-full w-full rounded-full bg-gradient-to-r from-zinc-600 via-zinc-100 to-zinc-600 shadow-[0_6px_14px_rgba(0,0,0,0.9)]" />
              {/* Angled 3D headshell & cartridge */}
              <div className="absolute -bottom-3.5 left-1/2 h-7 w-4 -translate-x-1/2 rotate-[18deg] rounded-[3px] border border-white/25 bg-gradient-to-b from-zinc-700 via-zinc-900 to-black shadow-[0_5px_12px_rgba(0,0,0,0.95)]">
                <div className="mx-auto mt-1 h-1.5 w-2 rounded-[1px] bg-zinc-400/50" />
                <div
                  className={`absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full transition-all duration-300 ${
                    tonearmEngaged
                      ? 'bg-[#E11D48] shadow-[0_0_10px_#E11D48]'
                      : 'bg-zinc-600'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet track caption directly beneath the 3D turntable */}
      <div
        className={`mt-12 flex flex-col items-center text-center transition-all duration-500 md:mt-14 ${
          cleanMode ? 'opacity-90' : 'opacity-100'
        }`}
      >
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-medium tracking-tight text-white md:text-[32px] [text-wrap:balance]">
          {track.title}
        </h1>
        <p className="mt-1.5 flex items-center gap-2 text-xs tracking-wide text-zinc-400 md:text-sm">
          <span>{track.artist}</span>
          {track.album ? (
            <>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="truncate max-w-[200px] md:max-w-[280px]">{track.album}</span>
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
