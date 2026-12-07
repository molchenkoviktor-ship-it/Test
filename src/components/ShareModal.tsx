import React, { useState, useEffect, useRef, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  Share2,
  Copy,
  Check,
  X,
  Smartphone,
  Info,
  Send,
  ShieldCheck,
  ExternalLink,
  Bot,
  AlertCircle,
} from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'mobile' | 'telegram'>('mobile');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedBotCmd, setCopiedBotCmd] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Dynamically resolve the live active URL of the application
  const liveUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location) {
      const origin = window.location.origin;
      if (origin && origin !== 'null' && !origin.startsWith('file:') && !origin.includes('localhost')) {
        return origin;
      }
    }
    // Reliable fallback to the active development deployment URL
    return 'https://ais-dev-ooxwpe4xudjcl5jbl3zhvc-605837512855.europe-west1.run.app';
  }, []);

  useEffect(() => {
    if (isOpen && activeTab === 'mobile' && canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        liveUrl,
        {
          width: 210,
          margin: 1.5,
          color: {
            dark: '#1e293b',
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) console.error('QR Code render error:', error);
        }
      );
    }
  }, [isOpen, activeTab, liveUrl]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // fallback
    }
  };

  const handleCopyBotFatherUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopiedBotCmd(true);
      setTimeout(() => setCopiedBotCmd(false), 2500);
    } catch {
      // fallback
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="ios-glass-card w-full max-w-lg rounded-3xl shadow-[0_24px_70px_rgba(15,23,42,0.22),inset_0_1.5px_1px_#fff] border border-white/80 overflow-hidden transform transition-all"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 px-5 py-4 text-white flex items-center justify-between border-b border-white/20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center backdrop-blur-xs shadow-inner">
              <Share2 className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">Посилання на додаток</h3>
              <p className="text-2xs text-blue-100">Мобільні телефони, ПК & Telegram</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs (iOS Glass Segmented Bar) */}
        <div className="flex border-b border-white/60 bg-white/40 p-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('mobile')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold rounded-2xl transition-all cursor-pointer ${
              activeTab === 'mobile'
                ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40 border border-transparent'
            }`}
          >
            <Smartphone className="w-4 h-4 text-blue-600" />
            <span>Активне посилання & QR</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('telegram')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold rounded-2xl transition-all cursor-pointer ${
              activeTab === 'telegram'
                ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40 border border-transparent'
            }`}
          >
            <Send className="w-4 h-4 text-sky-500" />
            <span>Telegram Mini App</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto bg-white/30">
          {/* TAB 1: MOBILE & QR */}
          {activeTab === 'mobile' && (
            <>
              {/* Fix Explanation Banner */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Помилку «Page not found» виправлено</span>
                </div>
                <p className="text-2xs text-emerald-800 leading-relaxed">
                  Попереднє посилання вело на ще неопублікований публічний контейнер Google Cloud. Тепер система використовує <strong>пряму активну адресу вашого сервера</strong>, яка працює без помилок 404!
                </p>
              </div>

              {/* QR Code Card */}
              <div className="flex flex-col items-center justify-center p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                <div className="p-2 bg-white rounded-xl shadow-xs border border-slate-200 inline-block mb-2">
                  <canvas ref={canvasRef} className="block" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span>Наведіть камеру смартфона на QR-код</span>
                </div>
                <p className="text-2xs text-slate-500 mt-0.5">
                  Камера смартфона миттєво відкриє діючу версію додатку
                </p>
              </div>

              {/* Shareable URL Copy Box */}
              <div className="space-y-1.5">
                <label className="block text-2xs font-bold uppercase tracking-wider text-slate-500">
                  Пряме робоче посилання на додаток:
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={liveUrl}
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800 select-all focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                      copiedUrl
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                    }`}
                  >
                    {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedUrl ? 'Скопійовано!' : 'Копіювати'}</span>
                  </button>
                </div>
              </div>

              {/* Open in new tab link */}
              <div className="flex items-center justify-between text-2xs text-slate-500 px-1">
                <span>Перевірити роботу в окремій вкладці:</span>
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:text-blue-800 font-semibold inline-flex items-center gap-1 hover:underline"
                >
                  <span>Відкрити додаток</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Tips for iPhone & Field Auditors */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="text-2xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-600" />
                  <span>Як додати іконку на екран iPhone:</span>
                </div>
                <p className="text-2xs text-slate-600 leading-relaxed">
                  Відкривши посилання в Safari на iPhone, натисніть значок <strong>«Поділитися»</strong> (квадрат зі стрілкою) → виберіть <strong>«На початковий екран»</strong>. Додаток запускатиметься як мобільна програма на весь екран.
                </p>
              </div>
            </>
          )}

          {/* TAB 2: TELEGRAM INTEGRATION */}
          {activeTab === 'telegram' && (
            <div className="space-y-4">
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl space-y-1 text-sky-950">
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Bot className="w-4 h-4 text-sky-600" />
                  <span>Запуск додатку прямо в Telegram</span>
                </div>
                <p className="text-2xs text-sky-800 leading-relaxed">
                  Додаток відкривається як вбудоване вікно просто в чаті Telegram (Telegram Mini App) як на iPhone, так і на Android!
                </p>
              </div>

              {/* Step by step */}
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-2xs">1</span>
                    <span>Відкрийте @BotFather у Telegram</span>
                  </div>
                  <p className="text-2xs text-slate-600 ml-7">
                    Виконайте команду створення бота: <span className="font-mono text-slate-800 font-semibold">/newbot</span> та вкажіть ім'я (наприклад: <em>Аудит ТТ</em>).
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-2xs">2</span>
                    <span>Налаштуйте кнопку меню (/setmenubutton)</span>
                  </div>
                  <p className="text-2xs text-slate-600 ml-7">
                    У @BotFather відправте команду <span className="font-mono text-slate-800 font-semibold">/setmenubutton</span>, оберіть свого бота, введіть назву кнопки <em>«Провести аудит»</em> та надішліть це робоче посилання:
                  </p>
                  <div className="ml-7 flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={liveUrl}
                      className="w-full px-2.5 py-1.5 text-2xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 select-all"
                    />
                    <button
                      type="button"
                      onClick={handleCopyBotFatherUrl}
                      className="px-2.5 py-1.5 text-2xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedBotCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedBotCmd ? 'Скопійовано!' : 'Копіювати URL'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-emerald-900">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xs">3</span>
                    <span>Готово!</span>
                  </div>
                  <p className="text-2xs text-emerald-800 ml-7 leading-relaxed">
                    Тепер у вашого бота з'явиться велика синя кнопка «Провести аудит», яка миттєво відкриватиме цей додаток усередині Telegram без помилок!
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Закрити
          </button>
        </div>
      </div>
    </div>
  );
};
