import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Download,
  CheckCircle2,
  Lock,
  WifiOff,
  Store,
  FileSpreadsheet,
  Settings,
  HardDrive,
  Smartphone,
  ChevronDown,
  ChevronUp,
  FileText,
  Copy,
  Check,
  RotateCcw,
  ShieldCheck,
  History,
  Sparkles,
  Database,
  HelpCircle,
  Cloud,
} from 'lucide-react';

import { INSTRUCTION_PLAIN_TEXT } from '../data/instructionText';

interface InstructionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstructionModal: React.FC<InstructionModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<string | null>('sec-1');
  const [hasCopied, setHasCopied] = useState(false);

  if (!isOpen) return null;

  const handleDownloadTxt = () => {
    const blob = new Blob([INSTRUCTION_PLAIN_TEXT], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'INSTRUCTION_Аудит_ТТ.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(INSTRUCTION_PLAIN_TEXT);
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), 2500);
    } catch {
      // Fallback in case clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = INSTRUCTION_PLAIN_TEXT;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), 2500);
    }
  };

  const sections = [
    {
      id: 'sec-1',
      title: '1. Загальний опис та 100-бальна система',
      icon: Store,
      color: 'text-blue-600',
      content: (
        <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
          <p>
            Додаток <strong>«Аудит Торгових Точок»</strong> призначений для регулярного інспекційного аудиту
            роздрібної фірмової мережі за 100-бальною еталонною шкалою якості.
          </p>
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5 font-mono text-2xs">
            <div className="font-bold text-slate-900 font-sans text-xs mb-1">5 обов'язкових блоків оцінювання:</div>
            <div>• Блок 1. Зовнішній вигляд та прилегла територія — <strong>10 балів</strong></div>
            <div>• Блок 2. Санітарний стан та чистота торгового залу — <strong>20 балів</strong></div>
            <div>• Блок 3. Стандарти обслуговування та персонал — <strong>25 балів</strong></div>
            <div>• Блок 4. Викладка продукції, асортимент та цінники — <strong>30 балів</strong></div>
            <div>• Блок 5. Касова дисципліна та фінансова звітність — <strong>15 балів</strong></div>
            <div className="pt-1 text-slate-500 font-sans border-t border-slate-200">
              Разом: рівно <strong>100 балів</strong> (100% відповідність стандарту).
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'sec-2',
      title: '2. Ролі доступу та захист PIN-кодом адміністратора',
      icon: Lock,
      color: 'text-amber-600',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>У системі передбачено два рівні доступу:</p>
          <ul className="list-disc list-inside space-y-1 text-2xs">
            <li>
              <strong>Аудитор:</strong> проведення перевірок, зйомка фото порушень, збереження чернеток, синхронізація та експорт.
            </li>
            <li>
              <strong>Адміністратор системи (захищено PIN-кодом):</strong> конструктор чек-листа, прив'язка правил Кіоску, редагування довідника аудиторів із прив'язкою до заводів (кнопка прямо в МЕНЮ), відміна 4 пунктів у формі, бекапи/відкат та очищення тестових даних.
            </li>
          </ul>
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-2xs text-amber-900 font-medium">
            🔒 Доступ адміністратора захищений системним PIN-кодом. Встановити або змінити код можна в меню «Налаштування» ➔ «Безпека».
          </div>
        </div>
      ),
    },
    {
      id: 'sec-3',
      title: '3. Офлайн-режим (робота без інтернету)',
      icon: WifiOff,
      color: 'text-rose-600',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            Якщо на смартфоні пропадає зв'язок (цокольний поверх, підвал, відсутність 4G), додаток автоматично
            переходить в <strong>автономний офлайн-режим</strong>.
          </p>
          <ul className="list-disc list-inside space-y-1 text-2xs">
            <li>Ви можете повноцінно проводити аудит, робити фотографії з камери та писати коментарі.</li>
            <li>Кнопка <strong>«Завершити та зафіксувати»</strong> надійно зберігає акт у чергу відправки на пристрої.</li>
            <li>При появі зв'язку всі збережені акти <strong>автоматично завантажуються в хмару Firebase</strong>.</li>
            <li>Також доступна кнопка ручного запуску: <em>«Синхронізувати зараз»</em>.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'sec-4',
      title: '4. Формат «Кіоск» (4 пункти відміни оцінювання)',
      icon: Store,
      color: 'text-emerald-600',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            Для ТТ формату Кіоск (павільйон) недоцільно оцінювати 4 специфічні пункти:
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-2xs font-medium">
            <div className="p-1.5 bg-slate-100 rounded border border-slate-200">1. Світлова вивіска</div>
            <div className="p-1.5 bg-slate-100 rounded border border-slate-200">2. Каво-машина</div>
            <div className="p-1.5 bg-slate-100 rounded border border-slate-200">3. Холодильне обладнання</div>
            <div className="p-1.5 bg-slate-100 rounded border border-slate-200">4. Підсобні приміщення</div>
          </div>
          <p className="text-2xs text-slate-600">
            <strong>Перерахунок максимуму:</strong> вага відмінених пунктів віднімається від 100 б. (наприклад, макс. стає 86 б.).
            Відсоток рахується від нового максимуму.
          </p>
          <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-2xs text-amber-900 font-semibold">
            🔒 Відміна та зміна цих пунктів дозволена лише адміністратору (з введенням PIN-коду).
          </div>
        </div>
      ),
    },
    {
      id: 'sec-5',
      title: '5. Фотофіксація порушень та авто-висновок',
      icon: FileText,
      color: 'text-indigo-600',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            - Кнопка <strong>«📸 Зробити фото»</strong> активує пряму зйомку з камери телефону.<br />
            - Зображення автоматично стискаються до ~70-120 КБ для швидкої передачі та не перевантажують пам'ять.<br />
            - Копія фото автоматично зберігається у файли/галерею телефону.<br />
            - Кнопка <strong>«✨ Автоматичний висновок»</strong> аналізує всі знижені бали та генерує готовий текст висновку і коригувальних дій.
          </p>
        </div>
      ),
    },
    {
      id: 'sec-6',
      title: '6. Зведена таблиця, друк А4 та експорт в Excel',
      icon: FileSpreadsheet,
      color: 'text-emerald-700',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            - Фільтруйте перевірки за періодом (Сьогодні, Місяць, Квартал, Довільний період), заводами, містами та категоріями оцінки.<br />
            - Натискайте на рядок для перегляду протоколу та друку офіційного акта (формат А4) з фотодоказами.<br />
            - Кнопка <strong>«Експорт в Excel (.xlsx)»</strong> вивантажує повну базу перевірок з усіма балами та коментарями.
          </p>
        </div>
      ),
    },
    {
      id: 'sec-7',
      title: '7. Автоматичний щоденний бекап бази, довідників та відкат (Rollback)',
      icon: HardDrive,
      color: 'text-purple-600',
      content: (
        <div className="space-y-3.5 text-xs text-slate-700 leading-relaxed">
          <p>
            У додатку реалізовано багаторівневу систему регулярного резервного копіювання з можливістю 
            миттєвого відновлення попереднього стану бази:
          </p>

          <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-xl space-y-1.5 text-2xs">
            <div className="font-bold text-purple-950 flex items-center gap-1.5 text-xs">
              <Database className="w-3.5 h-3.5 text-purple-700" />
              <span>Що входить у кожен зліпок (4 обов'язкові компоненти):</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-purple-900">
              <li><strong>Всі чек-листи:</strong> бали за 5 блоками, дати, коментарі порушень, ТТ, аудитори.</li>
              <li><strong>Довідник ТТ:</strong> номери магазинів, фабрики, міста, точні адреси, GPS-координати.</li>
              <li><strong>Довідник аудиторів:</strong> списки аудиторів із прив'язкою до заводів та ролями.</li>
              <li><strong>Шаблон чек-листа:</strong> 100-бальна шкала, критерії та налаштовані правила Кіоску.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Як працює автоматичний щодобовий бекап:</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-2xs text-slate-600 pl-1">
              <li>
                <strong>Щодоби (кожні 24 год):</strong> при першому запуску програми протягом дня система автоматично 
                створює зліпок, якщо з моменту попереднього минуло понад 24 години.
              </li>
              <li>
                <strong>При кожній оцінці:</strong> щоразу при натисканні «Завершити та зафіксувати» створюється страховий мікро-зліпок.
              </li>
              <li>
                <strong>Налаштування:</strong> у меню «Бекап & Відкат» ➔ вкладка «Автоматичний back copy» можна змінити інтервал (кожні 12, 24 або 48 год) або задати глибину (5, 10 чи 20 точок).
              </li>
            </ul>
          </div>

          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2 text-2xs text-amber-950">
            <div className="font-bold text-amber-900 flex items-center gap-1.5 text-xs">
              <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
              <span>Покрокова інструкція: Як виконати відкат (Rollback):</span>
            </div>
            <div className="space-y-1">
              <p><strong>Спосіб А (В 1 клік зі списку точок):</strong></p>
              <p className="pl-2">
                Відкрийте «Меню» ➔ «Бекап & Відкат (Back copy)» (потрібен PIN адміна) ➔ вкладка «Точки відновлення & Відкат» ➔ натисніть жовту кнопку <strong>«Відкотити базу»</strong> біля потрібної дати. Дані миттєво відновляться локально та у Firebase.
              </p>
            </div>
            <div className="space-y-1 pt-1 border-t border-amber-200/60">
              <p><strong>Спосіб Б (Відкат із раніше збереженого файлу .json):</strong></p>
              <p className="pl-2">
                У тій самій вкладці натисніть «Оберіть файл бекапу (.json)» ➔ виберіть режим <em>«Повна заміна»</em> (для повного відкату) або <em>«Безпечне об'єднання»</em> (щоб додати відсутні дані без видалення нових).
              </p>
            </div>
          </div>

          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1 text-2xs text-blue-950">
            <div className="font-bold text-blue-900 flex items-center gap-1.5 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
              <span>Правило 3-2-1 та хмарний бекап Google Cloud:</span>
            </div>
            <p>
              • <strong>Файл на комп'ютер:</strong> регулярно натискайте <em>«💾 Повний Back Copy бази (.json)»</em> і зберігайте на жорсткий диск або Google Drive на випадок втрати смартфона.<br />
              • <strong>Хмара Firebase:</strong> у Google Cloud Firestore доступний Point-in-Time Recovery (PITR) для відкату на будь-яку хвилину за останні 7 днів.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'sec-8',
      title: '8. Встановлення додатку на смартфон (PWA)',
      icon: Smartphone,
      color: 'text-indigo-600',
      content: (
        <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            Додаток підтримує технологію <strong>Progressive Web App (PWA)</strong> і працює як нативна програма на телефоні:
          </p>
          <ul className="list-disc list-inside space-y-1.5 text-2xs pl-1">
            <li>
              <strong>Android (Chrome):</strong> Натисніть меню браузера (три крапки) ➔ <em>«Встановити додаток»</em> або <em>«Додати на головний екран»</em>.
            </li>
            <li>
              <strong>iPhone / iPad (Safari):</strong> Натисніть кнопку «Поділитися» (іконка квадрата зі стрілкою) ➔ оберіть <em>«На початковий екран»</em>.
            </li>
            <li>
              Після встановлення програма запускається з іконки на екрані телефону на повний екран без панелей пошуку браузера.
            </li>
          </ul>
        </div>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="ios-glass-card rounded-3xl shadow-[0_24px_70px_rgba(15,23,42,0.22),inset_0_1.5px_1px_#fff] max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh] border border-white/80">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white px-5 py-4 flex items-center justify-between border-b border-white/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-blue-300 shadow-inner">
              <BookOpen className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold leading-tight tracking-tight">
                Інструкція користувача та адміністратора
              </h2>
              <p className="text-2xs text-blue-100">
                Повний посібник з роботи з додатком «Аудит Торгових Точок» v2.5
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="bg-white/40 px-5 py-3 border-b border-white/60 flex flex-wrap items-center justify-between gap-2 text-2xs">
          <div className="text-slate-700 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Формат документа: <strong className="font-semibold text-slate-950">Текстовий файл (.txt)</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="ios-glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-slate-700 font-semibold rounded-2xl cursor-pointer text-2xs"
              title="Скопіювати весь текст інструкції"
            >
              {hasCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Текст скопійовано!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Скопіювати текст</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="ios-glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-white font-bold rounded-2xl shadow-sm cursor-pointer text-2xs"
              title="Завантажити повну інструкцію у текстовому форматі .txt"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Завантажити текст (.txt)</span>
            </button>
          </div>
        </div>

        {/* Content Body: Accordion Sections */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5 flex-1 bg-white/20">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const isOpen = activeSection === sec.id;

            return (
              <div
                key={sec.id}
                className="ios-glass-card rounded-2xl overflow-hidden transition-all border border-white/70"
              >
                <button
                  type="button"
                  onClick={() => setActiveSection(isOpen ? null : sec.id)}
                  className="w-full flex items-center justify-between p-3.5 text-left bg-white/50 hover:bg-white/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 font-bold text-xs text-slate-900">
                    <Icon className={`w-4 h-4 ${sec.color}`} />
                    <span>{sec.title}</span>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {isOpen && (
                  <div className="p-4 bg-white/70 border-t border-white/60">
                    {sec.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white/60 border-t border-white/60 flex items-center justify-between">
          <div className="text-3xs text-slate-500">
            Для закриття натисніть хрестик або кнопку «Закрити».
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ios-glass-menu-trigger px-4 py-2 text-xs font-semibold rounded-2xl cursor-pointer"
          >
            Закрити інструкцію
          </button>
        </div>
      </div>
    </div>
  );
};
