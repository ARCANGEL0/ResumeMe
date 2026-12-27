import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { t } from '../../i18n';
import { useCVStore } from '../../store/cvStore';
import { getTemplateTheme } from '../templates/templateCatalog';
import { useShallow } from 'zustand/react/shallow';

const ACCENT_PRESETS = [
  { name: 'Ocean', color: '#176b78' },
  { name: 'Violet', color: '#7353c6' },
  { name: 'Rose', color: '#bd4c70' },
  { name: 'Terracotta', color: '#ad573d' },
  { name: 'Forest', color: '#36704f' },
  { name: 'Blue', color: '#3569b0' },
  { name: 'Amber', color: '#bd861f' },
];

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;

type Point = {
  x: number;
  y: number;
};

type TouchGestureState =
  | { mode: 'idle' }
  | { mode: 'section-drag' }
  | {
      mode: 'pan';
      startTouch: Point;
      startPanX: number;
      startPanY: number;
    }
  | {
      mode: 'pinch';
      startCenter: Point;
      startDistance: number;
      startZoom: number;
      startPanX: number;
      startPanY: number;
    };

interface ZoomablePreviewProps {
  children: React.ReactNode;
  className?: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getDistance(a: Point, b: Point) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function getTouchPoint(touch: React.Touch) {
  return { x: touch.clientX, y: touch.clientY };
}

function getSingleTouch(touches: React.TouchList) {
  return touches.item(0);
}

function getTouchPair(touches: React.TouchList): [React.Touch, React.Touch] | null {
  const first = touches.item(0);
  const second = touches.item(1);
  return first && second ? [first, second] : null;
}

function getBaseScaleForViewport(width: number) {
  if (width <= 480) {
    return 0.4;
  }

  if (width <= 768) {
    return 0.44;
  }

  if (width <= 1024) {
    return 0.48;
  }

  return 1;
}

export default function ZoomablePreview({ children, className }: ZoomablePreviewProps) {
  const { language, selectedTemplate, templateAccents, setTemplateAccent } = useCVStore(useShallow((state) => ({
    language: state.language,
    selectedTemplate: state.selectedTemplate,
    templateAccents: state.templateAccents,
    setTemplateAccent: state.setTemplateAccent,
  })));
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const currentAccent = templateAccents[selectedTemplate];
  const activeAccent = currentAccent ?? getTemplateTheme(selectedTemplate).accent;
  const colorControlRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [baseScale, setBaseScale] = useState(1);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isDesktopPanning, setIsDesktopPanning] = useState(false);
  const [paperSize, setPaperSize] = useState({ width: 794, height: 1123 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ zoom: 1, panX: 0, panY: 0, baseScale: 1 });
  const touchGestureRef = useRef<TouchGestureState>({ mode: 'idle' });
  const mousePanRef = useRef<{
    active: boolean;
    startPointer: Point;
    startPanX: number;
    startPanY: number;
  }>({
    active: false,
    startPointer: { x: 0, y: 0 },
    startPanX: 0,
    startPanY: 0,
  });

  stateRef.current = { zoom, panX, panY, baseScale };

  const resetView = useCallback(() => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    touchGestureRef.current = { mode: 'idle' };
    mousePanRef.current.active = false;
    setIsDesktopPanning(false);
  }, []);

  const getViewportPoint = useCallback((clientX: number, clientY: number): Point => {
    const bounds = viewportRef.current?.getBoundingClientRect();
    if (!bounds) {
      return { x: clientX, y: clientY };
    }

    return {
      x: clientX - bounds.left,
      y: clientY - bounds.top,
    };
  }, []);

  const applyZoomAtPoint = useCallback(
    (nextZoom: number, anchor: Point) => {
      const current = stateRef.current;
      const boundedZoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
      const currentScale = current.baseScale * current.zoom;
      const nextScale = current.baseScale * boundedZoom;

      if (currentScale === 0 || nextScale === 0) {
        return;
      }

      const contentX = (anchor.x - current.panX) / currentScale;
      const contentY = (anchor.y - current.panY) / currentScale;

      setZoom(boundedZoom);
      setPanX(anchor.x - contentX * nextScale);
      setPanY(anchor.y - contentY * nextScale);
    },
    [],
  );

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!isMobileViewport) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target?.closest('.preview-zoom-controls')) {
        return;
      }

      if (touchGestureRef.current.mode === 'section-drag') {
        return;
      }

      if (event.touches.length === 1 && target?.closest('.template-preview-section')) {
        touchGestureRef.current = { mode: 'section-drag' };
        return;
      }

      if (event.touches.length >= 2) {
        const touchPair = getTouchPair(event.touches);
        if (!touchPair) return;
        const [firstTouch, secondTouch] = touchPair;

        if (event.cancelable) {
          event.preventDefault();
        }

        const center = getViewportPoint(
          (firstTouch.clientX + secondTouch.clientX) / 2,
          (firstTouch.clientY + secondTouch.clientY) / 2,
        );

        touchGestureRef.current = {
          mode: 'pinch',
          startCenter: center,
          startDistance: getDistance(getTouchPoint(firstTouch), getTouchPoint(secondTouch)),
          startZoom: stateRef.current.zoom,
          startPanX: stateRef.current.panX,
          startPanY: stateRef.current.panY,
        };
        return;
      }

      if (event.touches.length === 1) {
        const touch = getSingleTouch(event.touches);
        if (!touch) return;

        if (event.cancelable) {
          event.preventDefault();
        }

        touchGestureRef.current = {
          mode: 'pan',
          startTouch: getViewportPoint(touch.clientX, touch.clientY),
          startPanX: stateRef.current.panX,
          startPanY: stateRef.current.panY,
        };
      }
    },
    [getViewportPoint, isMobileViewport],
  );

  const handleTouchMove = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!isMobileViewport) {
        return;
      }

      if (touchGestureRef.current.mode === 'section-drag') {
        if (event.cancelable) {
          event.preventDefault();
        }
        return;
      }

      if (event.touches.length >= 2) {
        const touchPair = getTouchPair(event.touches);
        if (!touchPair) return;
        const [firstTouch, secondTouch] = touchPair;

        if (event.cancelable) {
          event.preventDefault();
        }

        const currentCenter = getViewportPoint(
          (firstTouch.clientX + secondTouch.clientX) / 2,
          (firstTouch.clientY + secondTouch.clientY) / 2,
        );

        const gesture =
          touchGestureRef.current.mode === 'pinch'
            ? touchGestureRef.current
            : {
                mode: 'pinch' as const,
                startCenter: currentCenter,
                startDistance: getDistance(getTouchPoint(firstTouch), getTouchPoint(secondTouch)),
                startZoom: stateRef.current.zoom,
                startPanX: stateRef.current.panX,
                startPanY: stateRef.current.panY,
              };

        touchGestureRef.current = gesture;

        const currentDistance = getDistance(getTouchPoint(firstTouch), getTouchPoint(secondTouch));
        const nextZoom = clamp((gesture.startZoom * currentDistance) / Math.max(gesture.startDistance, 1), MIN_ZOOM, MAX_ZOOM);
        const startScale = stateRef.current.baseScale * gesture.startZoom;
        const nextScale = stateRef.current.baseScale * nextZoom;
        const contentX = (gesture.startCenter.x - gesture.startPanX) / startScale;
        const contentY = (gesture.startCenter.y - gesture.startPanY) / startScale;

        setZoom(nextZoom);
        setPanX(currentCenter.x - contentX * nextScale);
        setPanY(currentCenter.y - contentY * nextScale);
        return;
      }

      if (event.touches.length === 1) {
        const touch = getSingleTouch(event.touches);
        if (!touch) return;

        if (event.cancelable) {
          event.preventDefault();
        }

        const gesture =
          touchGestureRef.current.mode === 'pan'
            ? touchGestureRef.current
            : {
                mode: 'pan' as const,
                startTouch: getViewportPoint(touch.clientX, touch.clientY),
                startPanX: stateRef.current.panX,
                startPanY: stateRef.current.panY,
              };

        touchGestureRef.current = gesture;

        const currentPoint = getViewportPoint(touch.clientX, touch.clientY);
        setPanX(gesture.startPanX + currentPoint.x - gesture.startTouch.x);
        setPanY(gesture.startPanY + currentPoint.y - gesture.startTouch.y);
      }
    },
    [getViewportPoint, isMobileViewport],
  );

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!isMobileViewport) {
        return;
      }

      if (touchGestureRef.current.mode === 'section-drag') {
        if (event.touches.length === 0) {
          touchGestureRef.current = { mode: 'idle' };
        }
        return;
      }

      if (event.touches.length >= 2) {
        const touchPair = getTouchPair(event.touches);
        if (!touchPair) return;
        const [firstTouch, secondTouch] = touchPair;

        const center = getViewportPoint(
          (firstTouch.clientX + secondTouch.clientX) / 2,
          (firstTouch.clientY + secondTouch.clientY) / 2,
        );

        touchGestureRef.current = {
          mode: 'pinch',
          startCenter: center,
          startDistance: getDistance(getTouchPoint(firstTouch), getTouchPoint(secondTouch)),
          startZoom: stateRef.current.zoom,
          startPanX: stateRef.current.panX,
          startPanY: stateRef.current.panY,
        };
        return;
      }

      if (event.touches.length === 1) {
        const touch = getSingleTouch(event.touches);
        if (!touch) return;

        touchGestureRef.current = {
          mode: 'pan',
          startTouch: getViewportPoint(touch.clientX, touch.clientY),
          startPanX: stateRef.current.panX,
          startPanY: stateRef.current.panY,
        };
        return;
      }

      touchGestureRef.current = { mode: 'idle' };
    },
    [getViewportPoint, isMobileViewport],
  );

  const handleDesktopPanStart = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (isMobileViewport || event.button !== 0) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target?.closest('.preview-zoom-controls')) {
        return;
      }

      if (paperRef.current?.contains(target)) {
        return;
      }

      mousePanRef.current = {
        active: true,
        startPointer: getViewportPoint(event.clientX, event.clientY),
        startPanX: stateRef.current.panX,
        startPanY: stateRef.current.panY,
      };
      setIsDesktopPanning(true);
      event.preventDefault();
    },
    [getViewportPoint, isMobileViewport],
  );

  const zoomIn = useCallback(() => {
    if (isMobileViewport) {
      const bounds = viewportRef.current?.getBoundingClientRect();
      applyZoomAtPoint(stateRef.current.zoom + 0.2, bounds ? { x: bounds.width / 2, y: bounds.height / 2 } : { x: 0, y: 0 });
      return;
    }

    setZoom((current) => clamp(current + 0.2, MIN_ZOOM, MAX_ZOOM));
  }, [applyZoomAtPoint, isMobileViewport]);

  const zoomOut = useCallback(() => {
    if (isMobileViewport) {
      const bounds = viewportRef.current?.getBoundingClientRect();
      applyZoomAtPoint(stateRef.current.zoom - 0.2, bounds ? { x: bounds.width / 2, y: bounds.height / 2 } : { x: 0, y: 0 });
      return;
    }

    setZoom((current) => clamp(current - 0.2, MIN_ZOOM, MAX_ZOOM));
  }, [applyZoomAtPoint, isMobileViewport]);

  useEffect(() => {
    const updateViewportMode = () => {
      const mobile = window.innerWidth <= 1024;
      setIsMobileViewport(mobile);
      if (mobile) {
        setBaseScale(getBaseScaleForViewport(window.innerWidth));
      } else {
        const viewportWidth = viewportRef.current?.clientWidth ?? window.innerWidth;
        const paperWidth = paperRef.current?.offsetWidth ?? 794;
        const availableWidth = Math.max(280, viewportWidth - 36);
        setBaseScale(Math.min(1, availableWidth / Math.max(paperWidth, 1)));
      }
    };

    updateViewportMode();
    window.addEventListener('resize', updateViewportMode);
    return () => window.removeEventListener('resize', updateViewportMode);
  }, []);

  useEffect(() => {
    const panel = viewportRef.current?.closest('.preview-panel') as HTMLElement | null;
    if (!panel) return;

    const syncOffset = () => {
      const left = panel.getBoundingClientRect().left;
      document.documentElement.style.setProperty('--preview-left', `${Math.max(0, Math.round(left))}px`);
    };

    syncOffset();
    const observer = new ResizeObserver(syncOffset);
    observer.observe(panel);
    window.addEventListener('resize', syncOffset);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncOffset);
      document.documentElement.style.removeProperty('--preview-left');
    };
  }, []);

  useEffect(() => {
    const paper = paperRef.current;
    const viewport = viewportRef.current;
    if (!paper || !viewport) return;

    const measure = () => {
      const width = paper.offsetWidth;
      setPaperSize({ width, height: paper.offsetHeight });
      if (window.innerWidth > 1024) {
        const availableWidth = Math.max(280, viewport.clientWidth - 36);
        setBaseScale(Math.min(1, availableWidth / Math.max(width, 1)));
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paper);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleWindowMouseMove = (event: MouseEvent) => {
      if (!mousePanRef.current.active) {
        return;
      }

      const currentPoint = getViewportPoint(event.clientX, event.clientY);
      setPanX(mousePanRef.current.startPanX + currentPoint.x - mousePanRef.current.startPointer.x);
      setPanY(mousePanRef.current.startPanY + currentPoint.y - mousePanRef.current.startPointer.y);
    };

    const handleWindowMouseUp = () => {
      if (!mousePanRef.current.active) {
        return;
      }

      mousePanRef.current.active = false;
      setIsDesktopPanning(false);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [getViewportPoint]);

  useEffect(() => {
    setColorPickerOpen(false);
  }, [selectedTemplate]);

  useEffect(() => {
    if (!colorPickerOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!colorControlRef.current?.contains(event.target as Node)) setColorPickerOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setColorPickerOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [colorPickerOpen]);

  const scale = baseScale * zoom;

  return (
    <div className="preview-stage">
      <div
        ref={viewportRef}
        className={`preview-viewport ${isDesktopPanning ? 'is-panning' : ''}`}
        onMouseDown={handleDesktopPanStart}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{ touchAction: isMobileViewport ? 'none' : 'auto' }}
      >
        <div
          className="preview-paper-shell"
          style={
            isMobileViewport
              ? undefined
              : { width: `${paperSize.width * scale}px`, height: `${paperSize.height * scale}px` }
          }
        >
          <div
            ref={paperRef}
            className={className ?? 'preview-paper'}
            style={{
              transform: isMobileViewport
                ? `translate(${panX}px, ${panY}px) scale(${scale})`
                : `scale(${scale})`,
              transformOrigin: 'top left',
              userSelect: 'none',
            }}
          >
            {children}
          </div>
        </div>
      </div>

      <div className="preview-zoom-controls">
        <button type="button" onClick={zoomOut} aria-label="Zoom out">
          -
        </button>
        <button type="button" onClick={resetView} aria-label="Reset zoom">
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" onClick={zoomIn} aria-label="Zoom in">
          +
        </button>
        <div className="preview-color-control" ref={colorControlRef}>
          <button
            type="button"
            className="preview-color-trigger"
            onClick={() => selectedTemplate !== 'europass' && setColorPickerOpen((open) => !open)}
            aria-label={t(language, 'templateColor')}
            aria-expanded={colorPickerOpen && selectedTemplate !== 'europass'}
            aria-haspopup="dialog"
            disabled={selectedTemplate === 'europass'}
            title={selectedTemplate === 'europass' ? t(language, 'templateColorUnavailable') : t(language, 'templateColor')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="preview-color-trigger__icon">
              <path d="M12 3.2a8.8 8.8 0 1 0 0 17.6h1.1a2 2 0 0 0 1.4-3.4 1.3 1.3 0 0 1 .9-2.2h1.2A3.4 3.4 0 0 0 20 11.8C20 7 16.4 3.2 12 3.2Z" />
              <circle cx="7.8" cy="10" r="1" />
              <circle cx="11" cy="7.4" r="1" />
              <circle cx="15" cy="8.5" r="1" />
              <circle cx="7.6" cy="14" r="1" />
            </svg>
            <span className="preview-color-trigger__dot" style={{ backgroundColor: activeAccent }} />
          </button>
          {colorPickerOpen && selectedTemplate !== 'europass' && (
            <div className="preview-color-popover" role="dialog" aria-label={t(language, 'templateColor')}>
              <div className="preview-color-popover__heading">{t(language, 'templateColor')}</div>
              <div className="preview-color-swatches" role="group" aria-label={t(language, 'colorPresets')}>
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.color}
                    type="button"
                    className={`preview-color-swatch ${activeAccent === preset.color ? 'is-selected' : ''}`}
                    style={{ '--swatch-color': preset.color } as CSSProperties}
                    onClick={() => setTemplateAccent(selectedTemplate, preset.color)}
                    aria-label={`${preset.name} ${t(language, 'color')}`}
                    aria-pressed={activeAccent === preset.color}
                    title={preset.name}
                  />
                ))}
                <label
                  className={`preview-color-custom-orb ${currentAccent && !ACCENT_PRESETS.some((preset) => preset.color === currentAccent) ? 'is-selected' : ''}`}
                  aria-label={t(language, 'customColor')}
                  title={t(language, 'customColor')}
                >
                  <input
                    type="color"
                    value={activeAccent}
                    onChange={(event) => setTemplateAccent(selectedTemplate, event.target.value)}
                    aria-label={t(language, 'customColor')}
                  />
                </label>
              </div>
              <button
                type="button"
                className="preview-color-reset"
                onClick={() => setTemplateAccent(selectedTemplate, undefined)}
                disabled={!currentAccent}
              >
                {t(language, 'resetColor')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
