import { useState, useCallback, useEffect, useRef } from 'react';
import { YMaps, Map as YMap, Polygon as YPolygon } from '@pbe/react-yandex-maps';
import { Palette, Check, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type SeaId = 'black' | 'white' | 'red' | 'yellow';

const COLORS = {
  black: { id: 'black', hex: '#1A1A1A', label: 'Чёрный', textClass: 'text-white' },
  white: { id: 'white', hex: '#FFFFFF', label: 'Белый', textClass: 'text-[#1A1A1A] border-2 border-[#CBD5E1]' },
  red: { id: 'red', hex: '#EF4444', label: 'Красный', textClass: 'text-white' },
  yellow: { id: 'yellow', hex: '#FBBF24', label: 'Жёлтый', textClass: 'text-[#1A1A1A]' },
} as const;

interface SeaArea {
  id: SeaId;
  name: string;
  colorId: SeaId;
  bounds: [number, number][];
}

const SEAS: SeaArea[] = [
  {
    id: 'black',
    name: 'Чёрное море',
    colorId: 'black',
    bounds: [
      [40.9, 27.5], [41.2, 31.0], [42.0, 34.0], [41.0, 39.0], 
      [42.0, 41.5], [44.0, 39.0], [45.0, 37.0], [47.2, 39.2], 
      [46.0, 33.0], [46.5, 30.0], [45.0, 29.5], [43.5, 28.0]
    ],
  },
  {
    id: 'white',
    name: 'Белое море',
    colorId: 'white',
    bounds: [
      [66.5, 41.0], [65.0, 40.0], [63.7, 39.0], 
      [63.8, 35.0], [66.0, 34.0], [67.0, 43.0]
    ],
  },
  {
    id: 'red',
    name: 'Красное море',
    colorId: 'red',
    bounds: [
      [30.0, 32.5], [27.8, 35.2], [20.0, 39.0], [15.0, 42.0], 
      [12.6, 43.3], [12.6, 42.6], [15.0, 39.5], [20.0, 37.0], 
      [27.8, 33.5], [30.0, 32.2]
    ],
  },
  {
    id: 'yellow',
    name: 'Жёлтое море',
    colorId: 'yellow',
    bounds: [
      [31.5, 121.5], [34.0, 119.5], [39.0, 117.5], [39.5, 121.0], 
      [37.5, 122.5], [39.5, 124.0], [38.0, 125.0], [34.5, 126.0], 
      [32.0, 125.0]
    ],
  },
];

// Removed MapClickInterceptor as YMap has onClick built-in

export default function App() {
  const [selectedColor, setSelectedColor] = useState<SeaId | null>(null);
  const [paintedSeas, setPaintedSeas] = useState<Record<SeaId, boolean>>({
    black: false,
    white: false,
    red: false,
    yellow: false,
  });
  
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // iframe Integration State
  const [isAlreadySolved, setIsAlreadySolved] = useState(false);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { type, solved, progress } = event.data || {};
      if (type === 'rebus:init') {
        if (solved) {
          setIsAlreadySolved(true);
          setPaintedSeas({ black: true, white: true, red: true, yellow: true });
        } else if (progress && progress.paintedSeas) {
          setPaintedSeas(progress.paintedSeas);
        }
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const notifyStarted = useCallback(() => {
    if (!hasStartedRef.current && !isAlreadySolved) {
      hasStartedRef.current = true;
      window.parent.postMessage({ type: 'rebus:started' }, '*');
    }
  }, [isAlreadySolved]);

  const notifyProgress = useCallback((state: any) => {
    window.parent.postMessage({ type: 'rebus:progress', data: state }, '*');
  }, []);

  const notifySolved = useCallback(() => {
    window.parent.postMessage({ type: 'rebus:solved' }, '*');
  }, []);

  const notifyClose = useCallback(() => {
    window.parent.postMessage({ type: 'rebus:close' }, '*');
  }, []);

  // Clear toast after 3 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  }, []);

  const handleSeaClick = (sea: SeaArea) => {
    if (isAlreadySolved) return;
    notifyStarted();

    if (!selectedColor) {
      showToast('Сначала выберите цвет на палитре!', 'info');
      return;
    }

    if (paintedSeas[sea.id]) {
      showToast(`${sea.name} уже раскрашено.`, 'info');
      return;
    }

    if (selectedColor === sea.colorId) {
      const newPaintedSeas = { ...paintedSeas, [sea.id]: true };
      setPaintedSeas(newPaintedSeas);
      notifyProgress({ paintedSeas: newPaintedSeas });
      showToast(`Верно! Вы раскрасили ${sea.name}.`, 'success');
      setSelectedColor(null); // Reset brush

      if (Object.values(newPaintedSeas).every(Boolean)) {
        notifySolved();
      }
    } else {
      showToast(`Неправильный цвет для этой области. Вспоминайте названия!`, 'error');
    }
  };

  const handleMapMiss = useCallback(() => {
    if (isAlreadySolved) return;
    notifyStarted();
    if (selectedColor) {
      showToast('Это не то море. Ищите внимательнее!', 'error');
    }
  }, [selectedColor, showToast, isAlreadySolved, notifyStarted]);

  const progress = Object.values(paintedSeas).filter(Boolean).length;
  const isWin = progress === 4;

  return (
    <div className="flex flex-col h-screen w-full bg-[#0F172A] text-[#F8FAFC] font-sans overflow-hidden">
      {/* Header & Controls */}
      <header className="px-6 md:px-10 py-6 bg-[#1E293B]/50 border-b-2 border-[#334155] flex flex-col md:flex-row justify-between items-center z-10 shrink-0 gap-4 md:gap-0">
        <div className="title-area">
          <h1 className="m-0 text-2xl md:text-[28px] uppercase tracking-[2px] bg-gradient-to-r from-amber-400 to-red-500 bg-clip-text text-transparent font-bold">
            Цветные моря
          </h1>
        </div>
        <div className="flex flex-col items-center md:items-end w-full md:w-auto">
          <span className="text-[14px] text-slate-400">ПРОГРЕСС: <b className="text-white">{progress} / 4</b></span>
          <div className="w-full md:w-[200px] h-2 bg-slate-700 rounded-full mt-1.5 overflow-hidden">
            <div className="h-full bg-amber-400 rounded-full transition-all duration-300" style={{ width: `${(progress / 4) * 100}%` }}></div>
          </div>
        </div>
      </header>

      {/* Main Map Area */}
      <main className="flex-1 flex flex-col md:flex-row relative overflow-hidden">
        <aside className="w-full md:w-[280px] p-6 md:p-8 bg-[#0F172A]/80 border-b md:border-b-0 md:border-r border-[#334155] flex flex-col gap-6 md:gap-8 shrink-0 z-10 overflow-y-auto max-h-[40vh] md:max-h-none">
          <section>
            <h3 className="text-[12px] font-bold text-slate-400 mb-4 tracking-wider uppercase">1. Выберите цвет</h3>
            <div className="grid grid-cols-2 gap-4">
              {Object.values(COLORS).map((color) => {
                const isPainted = paintedSeas[color.id as SeaId];
                const isSelected = selectedColor === color.id;
                return (
                  <button
                    key={color.id}
                    disabled={isPainted || isAlreadySolved}
                    onClick={() => {
                      if (isAlreadySolved) return;
                      notifyStarted();
                      setSelectedColor(isSelected ? null : color.id as SeaId);
                    }}
                    className={cn(
                      "relative flex items-center justify-center h-16 md:h-20 rounded-2xl border-4 transition-all duration-200 cursor-pointer text-xs font-bold uppercase tracking-[1px]",
                      isPainted || isAlreadySolved && !isPainted ? "opacity-30 cursor-not-allowed pointer-events-none grayscale" : "hover:scale-105 active:scale-95",
                      isSelected ? "border-[#F8FAFC] scale-105 shadow-[0_0_20px_rgba(255,255,255,0.2)]" : "border-transparent",
                      color.textClass
                    )}
                    style={{ backgroundColor: color.hex }}
                  >
                    {color.label}
                    {isPainted && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-xl">
                        <Check className="w-8 h-8 text-green-400" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
          
          <section className="hidden md:block">
            <h3 className="text-[12px] font-bold text-slate-400 mb-4 tracking-wider uppercase">2. Цели на карте</h3>
            <div className="flex flex-col gap-3">
              {SEAS.map((sea) => {
                const isFound = paintedSeas[sea.id];
                return (
                  <div key={sea.id} className={cn(
                    "flex items-center gap-3 p-3 rounded-xl transition-all duration-300",
                    isFound ? "opacity-100 bg-green-500/20 border border-green-500/50" : "bg-slate-700/40 opacity-60 border border-transparent"
                  )}>
                    <div className={cn(
                      "w-5 h-5 flex items-center justify-center border-2 rounded-md transition-colors",
                      isFound ? "bg-green-500 border-green-500" : "border-slate-500"
                    )}>
                      {isFound && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <span className={cn(
                      "font-medium text-sm",
                      isFound ? "text-green-400" : "text-slate-300"
                    )}>{sea.name}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>

        <section className="flex-1 relative bg-[#0C4A6E] overflow-hidden z-0">
          <YMaps query={{ apikey: 'c6a5c3c6-8ef5-46b2-8446-face3ab9734f', lang: 'ru_RU' }}>
            <YMap 
              defaultState={{ center: [35, 40], zoom: 3 }} 
              options={{ suppressMapOpenBlock: true }}
              className={cn("w-full h-full transition-all duration-300", selectedColor && "cursor-crosshair")}
              onClick={handleMapMiss}
            >
              {/* Render the Sea Areas */}
              {SEAS.map((sea) => {
                const isDiscovered = paintedSeas[sea.id];
                return (
                  <YPolygon
                    key={sea.id}
                    geometry={[sea.bounds]}
                    options={{
                      fillColor: COLORS[sea.colorId].hex,
                      fillOpacity: isDiscovered ? 0.7 : 0.01, // Invisible if not discovered but clickable
                      strokeColor: isDiscovered ? COLORS[sea.colorId].hex : '#00000000',
                      strokeWidth: isDiscovered ? 2 : 0,
                      cursor: isAlreadySolved ? 'default' : (selectedColor ? 'crosshair' : 'pointer')
                    }}
                    onClick={(e: any) => {
                      if (e.stopPropagation) e.stopPropagation();
                      handleSeaClick(sea);
                    }}
                  />
                );
              })}
            </YMap>
          </YMaps>

        {/* Global Toast Overlay */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className="absolute bottom-8 right-8 z-[1000] bg-white/95 text-slate-900 px-6 py-4 rounded-2xl shadow-[0_10px_25px_rgba(0,0,0,0.3)] max-w-[300px]"
            >
              <h4 className={cn("m-0 mb-1 text-lg font-bold", 
                toast.type === 'error' ? 'text-red-600' : 'text-sky-900'
              )}>
                {toast.type === 'success' ? 'Отлично!' : toast.type === 'error' ? 'Упс...' : 'Подсказка'}
              </h4>
              <p className="m-0 text-sm leading-relaxed">
                {toast.message}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Win Modal Overlay */}
        <AnimatePresence>
          {isWin && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-[2000] flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-auto"
            >
              <motion.div 
                initial={{ scale: 0.8, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: "spring", bounce: 0.5 }}
                className="bg-[#0F172A] p-8 rounded-2xl shadow-[0_0_50px_rgba(251,191,36,0.3)] max-w-sm text-center border-4 border-amber-400 m-4"
              >
                <div className="w-20 h-20 bg-amber-400/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-400">
                  <Check className="w-10 h-10 text-amber-400" />
                </div>
                <h2 className="text-3xl font-extrabold text-white mb-2 uppercase tracking-wide">
                  {isAlreadySolved ? "Уже решено!" : "Победа!"}
                </h2>
                <p className="text-slate-300 mb-6">
                  {isAlreadySolved
                    ? "Вы уже успешно решили этот ребус ранее."
                    : "Вы превосходно знаете географию. Все цветные моря успешно найдены."}
                </p>
                <button 
                  onClick={notifyClose}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-[0_0_15px_rgba(16,185,129,0.5)] hover:shadow-[0_0_25px_rgba(16,185,129,0.7)] active:scale-95"
                >
                  Закрыть
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        </section>
      </main>
    </div>
  );
}

