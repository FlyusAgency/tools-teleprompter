'use client';

import { useState, useEffect, useRef, useCallback, CSSProperties } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

type Mode = 'edit' | 'countdown' | 'present';

interface Settings {
  fontSize: number;
  lineHeight: number;
  paddingX: number;
  speed: number;
  mirrorH: boolean;
  mirrorV: boolean;
  bgColor: string;
  textColor: string;
  countdown: number;
  fontFamily: string;
  bold: boolean;
  showReadingLine: boolean;
  readingLinePos: number;
  textAlign: 'left' | 'center' | 'right';
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SAMPLE_TEXT = `Bem-vindo ao FlyUs Teleprompter

Substitua este texto com o seu script. Você pode editar livremente o conteúdo antes de iniciar a apresentação.

Use os controles à direita para personalizar:
• Tamanho e estilo da fonte
• Velocidade de rolagem
• Margens e layout
• Efeitos de espelho
• Cores de fundo e texto

Quando estiver pronto, clique em "Iniciar Apresentação" ou pressione o botão no canto superior direito.

Durante a apresentação:
• ESPAÇO — pausar / retomar
• ESC — sair da apresentação
• ↑ — aumentar velocidade
• ↓ — diminuir velocidade
• HOME — voltar ao início`;

const DEFAULT_SETTINGS: Settings = {
  fontSize: 56,
  lineHeight: 1.7,
  paddingX: 12,
  speed: 3,
  mirrorH: false,
  mirrorV: false,
  bgColor: '#0a0a0a',
  textColor: '#ffffff',
  countdown: 3,
  fontFamily: 'Georgia, serif',
  bold: false,
  showReadingLine: true,
  readingLinePos: 45,
  textAlign: 'center',
};

const BG_PRESETS = ['#0a0a0a', '#1a1a2e', '#0d2137', '#0d1a0a', '#1a0a0a'];
const TEXT_PRESETS = ['#ffffff', '#f5f5dc', '#00ff88', '#ffdd00', '#87ceeb'];

const FONT_OPTIONS = [
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: "'Times New Roman', serif" },
  { label: 'Arial (Sans-serif)', value: 'Arial, sans-serif' },
  { label: 'Helvetica Neue', value: "'Helvetica Neue', sans-serif" },
  { label: 'Trebuchet MS', value: "'Trebuchet MS', sans-serif" },
  { label: 'Courier New (Mono)', value: "'Courier New', monospace" },
  { label: 'System UI', value: 'system-ui, sans-serif' },
];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function TeleprompterApp() {
  const [mode, setMode] = useState<Mode>('edit');
  const [text, setText] = useState(SAMPLE_TEXT);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdownVal, setCountdownVal] = useState(0);
  const [progress, setProgress] = useState(0);
  const [showControls, setShowControls] = useState(true);

  // Refs for animation loop (avoid stale closures)
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const speedRef = useRef(settings.speed);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync mutable refs
  useEffect(() => { speedRef.current = settings.speed; }, [settings.speed]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings(prev => ({ ...prev, [key]: value }));

  // ─── Animation Loop ──────────────────────────────────────────────────────────

  const animate = useCallback((timestamp: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = timestamp;
    const delta = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
    lastTimeRef.current = timestamp;

    if (containerRef.current && isPlayingRef.current) {
      const pps = speedRef.current * 30;
      scrollPosRef.current += pps * delta;
      containerRef.current.scrollTop = scrollPosRef.current;

      const maxScroll =
        containerRef.current.scrollHeight - containerRef.current.clientHeight;

      if (maxScroll > 0) {
        const prog = Math.min(100, (scrollPosRef.current / maxScroll) * 100);
        setProgress(prog);

        if (scrollPosRef.current >= maxScroll) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          setProgress(100);
          return;
        }
      }
    }

    animFrameRef.current = requestAnimationFrame(animate);
  }, []);

  // Start / stop animation
  useEffect(() => {
    if (isPlaying && mode === 'present') {
      lastTimeRef.current = 0;
      animFrameRef.current = requestAnimationFrame(animate);
    } else if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [isPlaying, mode, animate]);

  // ─── Countdown ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (mode !== 'countdown') return;
    if (countdownVal <= 0) {
      setMode('present');
      setIsPlaying(true);
      return;
    }
    const t = setTimeout(() => setCountdownVal(v => v - 1), 1000);
    return () => clearTimeout(t);
  }, [mode, countdownVal]);

  // ─── Keyboard Shortcuts ──────────────────────────────────────────────────────

  useEffect(() => {
    if (mode !== 'present') return;

    const handle = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          setIsPlaying(p => {
            isPlayingRef.current = !p;
            return !p;
          });
          break;
        case 'Escape':
          exitPresentation();
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSettings(s => {
            const v = Math.min(20, s.speed + 1);
            speedRef.current = v;
            return { ...s, speed: v };
          });
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSettings(s => {
            const v = Math.max(1, s.speed - 1);
            speedRef.current = v;
            return { ...s, speed: v };
          });
          break;
        case 'Home':
          scrollPosRef.current = 0;
          if (containerRef.current) containerRef.current.scrollTop = 0;
          setProgress(0);
          break;
      }
    };

    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // ─── Auto-hide Controls ──────────────────────────────────────────────────────

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => setShowControls(false), 3500);
  }, []);

  useEffect(() => {
    if (mode === 'present') {
      resetControlsTimer();
    }
    return () => {
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, [mode, resetControlsTimer]);

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const startPresentation = () => {
    scrollPosRef.current = 0;
    setProgress(0);
    if (containerRef.current) containerRef.current.scrollTop = 0;

    if (settings.countdown > 0) {
      setCountdownVal(settings.countdown);
      setMode('countdown');
    } else {
      setMode('present');
      setIsPlaying(true);
    }
  };

  const exitPresentation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
    setMode('edit');
    scrollPosRef.current = 0;
    setProgress(0);
  }, []);

  const getMirrorStyle = (): CSSProperties => {
    const sx = settings.mirrorH ? -1 : 1;
    const sy = settings.mirrorV ? -1 : 1;
    if (sx === 1 && sy === 1) return {};
    return { transform: `scale(${sx}, ${sy})`, transformOrigin: 'center center' };
  };

  // ─── Countdown Screen ─────────────────────────────────────────────────────────

  if (mode === 'countdown') {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{ backgroundColor: settings.bgColor }}
      >
        <div
          className="font-bold select-none animate-pulse"
          style={{
            color: settings.textColor,
            fontSize: 'min(35vw, 35vh)',
            lineHeight: 1,
            opacity: 0.9,
          }}
        >
          {countdownVal}
        </div>
      </div>
    );
  }

  // ─── Presentation Screen ──────────────────────────────────────────────────────

  if (mode === 'present') {
    return (
      <div
        className="fixed inset-0 overflow-hidden presentation-mode"
        style={{
          backgroundColor: settings.bgColor,
          cursor: showControls ? 'default' : 'none',
        }}
        onMouseMove={resetControlsTimer}
        onTouchStart={resetControlsTimer}
      >
        {/* Reading line */}
        {settings.showReadingLine && (
          <div
            className="absolute left-0 right-0 pointer-events-none z-10"
            style={{
              top: `${settings.readingLinePos}%`,
              height: '2px',
              background: `linear-gradient(to right, transparent 0%, ${settings.textColor}55 20%, ${settings.textColor}88 50%, ${settings.textColor}55 80%, transparent 100%)`,
            }}
          />
        )}

        {/* Scrollable text */}
        <div
          ref={containerRef}
          className="absolute inset-0 overflow-y-scroll no-scrollbar"
        >
          <div
            style={{
              paddingTop: `${settings.readingLinePos}vh`,
              paddingBottom: `${100 - settings.readingLinePos + 20}vh`,
              paddingLeft: `${settings.paddingX}%`,
              paddingRight: `${settings.paddingX}%`,
              ...getMirrorStyle(),
            }}
          >
            <p
              style={{
                fontSize: `${settings.fontSize}px`,
                lineHeight: settings.lineHeight,
                color: settings.textColor,
                fontFamily: settings.fontFamily,
                fontWeight: settings.bold ? 'bold' : 'normal',
                whiteSpace: 'pre-wrap',
                textAlign: settings.textAlign,
                margin: 0,
              }}
            >
              {text}
            </p>
          </div>
        </div>

        {/* Top controls overlay */}
        <div
          className="absolute top-0 left-0 right-0 z-20 transition-opacity duration-500"
          style={{ opacity: showControls ? 1 : 0, pointerEvents: showControls ? 'auto' : 'none' }}
        >
          <div
            className="flex items-center gap-3 px-5 py-4"
            style={{
              background: 'linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.6) 70%, transparent 100%)',
            }}
          >
            {/* Play/Pause */}
            <ControlButton
              onClick={() => setIsPlaying(p => !p)}
              title={isPlaying ? 'Pausar (Espaço)' : 'Retomar (Espaço)'}
            >
              {isPlaying ? (
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M6 4h4v16H6zm8 0h4v16h-4z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </ControlButton>

            {/* Stop/Exit */}
            <ControlButton onClick={exitPresentation} title="Sair (ESC)">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M6 6h12v12H6z" />
              </svg>
            </ControlButton>

            {/* Divider */}
            <div className="w-px h-8 bg-white/20 mx-1" />

            {/* Speed */}
            <div className="flex items-center gap-3 flex-1">
              <span className="text-white/60 text-sm whitespace-nowrap hidden sm:block">
                Velocidade
              </span>
              <button
                onClick={() => {
                  const v = Math.max(1, settings.speed - 1);
                  speedRef.current = v;
                  update('speed', v);
                }}
                className="text-white/70 hover:text-white text-lg leading-none px-1"
              >
                −
              </button>
              <input
                type="range"
                min={1}
                max={20}
                value={settings.speed}
                onChange={e => {
                  const v = Number(e.target.value);
                  speedRef.current = v;
                  update('speed', v);
                }}
                className="w-28 sm:w-40"
                style={{ accentColor: settings.textColor }}
              />
              <button
                onClick={() => {
                  const v = Math.min(20, settings.speed + 1);
                  speedRef.current = v;
                  update('speed', v);
                }}
                className="text-white/70 hover:text-white text-lg leading-none px-1"
              >
                +
              </button>
              <span className="text-white font-mono text-sm w-5 text-right">
                {settings.speed}
              </span>
            </div>

            {/* Divider */}
            <div className="w-px h-8 bg-white/20 mx-1" />

            {/* Progress */}
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-24 sm:w-36 h-1.5 rounded-full overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.2)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progress}%`, background: settings.textColor }}
                />
              </div>
              <span className="text-white/80 font-mono text-sm w-10 text-right">
                {Math.round(progress)}%
              </span>
            </div>

            {/* Exit label */}
            <button
              onClick={exitPresentation}
              className="text-white/40 hover:text-white/80 text-xs transition-colors hidden md:block whitespace-nowrap ml-2"
            >
              ESC para sair
            </button>
          </div>
        </div>

        {/* Bottom hint */}
        <div
          className="absolute bottom-4 left-0 right-0 text-center z-20 pointer-events-none transition-opacity duration-500"
          style={{ opacity: showControls ? 0.35 : 0 }}
        >
          <span className="text-white text-xs">
            ESPAÇO: pausa &nbsp;·&nbsp; ↑↓: velocidade &nbsp;·&nbsp; HOME: início &nbsp;·&nbsp; ESC: sair
          </span>
        </div>
      </div>
    );
  }

  // ─── Edit Screen ─────────────────────────────────────────────────────────────

  return (
    <div className="h-full flex flex-col" style={{ background: '#111111', color: '#e5e5e5' }}>
      {/* Header */}
      <header
        className="flex items-center justify-between px-6 py-4 flex-shrink-0"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', background: '#0d0d0d' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}
          >
            T
          </div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            FlyUs Teleprompter
          </h1>
        </div>
        <button
          onClick={startPresentation}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white text-sm transition-all hover:scale-105 active:scale-95"
          style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
            <path d="M8 5v14l11-7z" />
          </svg>
          Iniciar Apresentação
        </button>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Text editor */}
        <div className="flex-1 flex flex-col p-5 min-w-0 gap-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-widest text-white/40">
              Script
            </label>
            <span className="text-xs text-white/30">
              {text.length} caracteres · {text.split(/\s+/).filter(Boolean).length} palavras
            </span>
          </div>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            className="flex-1 rounded-xl p-5 text-base resize-none focus:outline-none transition-all"
            style={{
              background: '#1c1c1c',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#e5e5e5',
              fontFamily: settings.fontFamily,
              fontSize: `${Math.max(13, Math.min(16, settings.fontSize * 0.25 + 10))}px`,
              lineHeight: settings.lineHeight,
              fontWeight: settings.bold ? 'bold' : 'normal',
            }}
            placeholder="Digite ou cole seu script aqui..."
            spellCheck={false}
          />

          {/* Preview bar */}
          <div
            className="rounded-xl px-5 py-4 flex items-center gap-4"
            style={{ background: settings.bgColor, border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <span className="text-xs text-white/30 flex-shrink-0">Prévia:</span>
            <p
              className="text-base flex-1 truncate"
              style={{
                color: settings.textColor,
                fontFamily: settings.fontFamily,
                fontWeight: settings.bold ? 'bold' : 'normal',
                fontSize: '18px',
                textAlign: settings.textAlign,
                ...getMirrorStyle(),
              }}
            >
              {text.split('\n')[0] || 'Texto de exemplo'}
            </p>
          </div>
        </div>

        {/* Settings panel */}
        <aside
          className="w-72 flex-shrink-0 overflow-y-auto no-scrollbar"
          style={{
            background: '#161616',
            borderLeft: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <div className="p-5 space-y-7">

            {/* Text */}
            <SettingsSection title="Texto">
              <SliderRow
                label="Tamanho" value={settings.fontSize} min={20} max={120} unit="px"
                onChange={v => update('fontSize', v)}
              />
              <SliderRow
                label="Entrelinha" value={settings.lineHeight} min={1.0} max={3.0}
                step={0.1} display={settings.lineHeight.toFixed(1)} unit="×"
                onChange={v => update('lineHeight', v)}
              />
              <div className="space-y-1.5">
                <span className="text-xs text-white/45 uppercase tracking-wider">Fonte</span>
                <select
                  value={settings.fontFamily}
                  onChange={e => update('fontFamily', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                  style={{ background: '#252525', border: '1px solid rgba(255,255,255,0.1)', color: '#e5e5e5' }}
                >
                  {FONT_OPTIONS.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs text-white/45 uppercase tracking-wider">Alinhamento</span>
                <div className="flex gap-2">
                  {(['left', 'center', 'right'] as const).map(align => (
                    <button
                      key={align}
                      onClick={() => update('textAlign', align)}
                      title={align}
                      className="flex-1 py-1.5 rounded-lg text-sm transition-all"
                      style={{
                        background: settings.textAlign === align ? '#3b82f6' : '#252525',
                        border: '1px solid rgba(255,255,255,0.08)',
                        color: settings.textAlign === align ? '#fff' : '#aaa',
                      }}
                    >
                      {align === 'left' ? '≡ Esq' : align === 'center' ? '≡ Cen' : '≡ Dir'}
                    </button>
                  ))}
                </div>
              </div>
              <ToggleRow
                label="Negrito" value={settings.bold}
                onChange={v => update('bold', v)}
              />
            </SettingsSection>

            {/* Layout */}
            <SettingsSection title="Layout">
              <SliderRow
                label="Margem Lateral" value={settings.paddingX} min={0} max={40} unit="%"
                onChange={v => update('paddingX', v)}
              />
              <ToggleRow
                label="Linha de Leitura" value={settings.showReadingLine}
                onChange={v => update('showReadingLine', v)}
              />
              {settings.showReadingLine && (
                <SliderRow
                  label="Posição da Linha" value={settings.readingLinePos} min={20} max={80} unit="%"
                  onChange={v => update('readingLinePos', v)}
                />
              )}
            </SettingsSection>

            {/* Scroll */}
            <SettingsSection title="Rolagem">
              <SliderRow
                label="Velocidade" value={settings.speed} min={1} max={20}
                onChange={v => { speedRef.current = v; update('speed', v); }}
              />
              <SliderRow
                label="Contagem Regressiva" value={settings.countdown} min={0} max={10} unit="s"
                onChange={v => update('countdown', v)}
              />
            </SettingsSection>

            {/* Mirror */}
            <SettingsSection title="Espelhamento">
              <ToggleRow
                label="Horizontal (↔)" description="Inverte esquerda / direita"
                value={settings.mirrorH}
                onChange={v => update('mirrorH', v)}
              />
              <ToggleRow
                label="Vertical (↕)" description="Inverte cima / baixo"
                value={settings.mirrorV}
                onChange={v => update('mirrorV', v)}
              />
            </SettingsSection>

            {/* Colors */}
            <SettingsSection title="Cores">
              <ColorRow
                label="Fundo" value={settings.bgColor} presets={BG_PRESETS}
                onChange={v => update('bgColor', v)}
              />
              <ColorRow
                label="Texto" value={settings.textColor} presets={TEXT_PRESETS}
                onChange={v => update('textColor', v)}
              />
            </SettingsSection>

          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── UI Sub-components ────────────────────────────────────────────────────────

function ControlButton({
  onClick, title, children,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="w-10 h-10 flex items-center justify-center rounded-full text-white transition-all hover:scale-110 active:scale-90"
      style={{ background: 'rgba(255,255,255,0.15)', border: '1.5px solid rgba(255,255,255,0.25)' }}
    >
      {children}
    </button>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-widest text-white/35 mb-3.5">
        {title}
      </h3>
      <div className="space-y-3.5">{children}</div>
    </div>
  );
}

function SliderRow({
  label, value, min, max, step = 1, unit = '', display, onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  display?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className="text-sm text-white/65">{label}</span>
        <span className="text-sm font-mono text-white/90">
          {display ?? value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none"
        style={{ accentColor: '#3b82f6' }}
      />
    </div>
  );
}

function ToggleRow({
  label, description, value, onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <span className="text-sm text-white/65">{label}</span>
        {description && (
          <p className="text-xs text-white/30 leading-tight mt-0.5">{description}</p>
        )}
      </div>
      <button
        onClick={() => onChange(!value)}
        className="relative flex-shrink-0 w-10 h-6 rounded-full transition-colors duration-200"
        style={{ background: value ? '#3b82f6' : 'rgba(255,255,255,0.12)' }}
      >
        <span
          className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200"
          style={{ left: value ? '18px' : '2px' }}
        />
      </button>
    </div>
  );
}

function ColorRow({
  label, value, presets, onChange,
}: {
  label: string;
  value: string;
  presets: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="text-sm text-white/65">{label}</span>
      <div className="flex items-center gap-2 flex-wrap">
        {presets.map(c => (
          <button
            key={c}
            onClick={() => onChange(c)}
            title={c}
            className="w-7 h-7 rounded-full transition-all duration-150 hover:scale-110"
            style={{
              background: c,
              boxShadow:
                value === c
                  ? '0 0 0 2px #111, 0 0 0 4px white'
                  : '0 0 0 1.5px rgba(255,255,255,0.18)',
              transform: value === c ? 'scale(1.15)' : 'scale(1)',
            }}
          />
        ))}
        {/* Custom color picker */}
        <label
          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 relative overflow-hidden"
          style={{
            background: value,
            boxShadow:
              !presets.includes(value)
                ? '0 0 0 2px #111, 0 0 0 4px white'
                : '0 0 0 1.5px rgba(255,255,255,0.18)',
          }}
          title="Cor personalizada"
        >
          <input
            type="color"
            value={value}
            onChange={e => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
          {presets.includes(value) && (
            <span className="text-white/60 text-xs font-bold pointer-events-none">+</span>
          )}
        </label>
      </div>
    </div>
  );
}
