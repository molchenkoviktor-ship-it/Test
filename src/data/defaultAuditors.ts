import { AuditorProfile } from '../types/audit';

export const DEFAULT_AUDITORS: AuditorProfile[] = [
  {
    id: 'auditor-test',
    fullName: 'Тестовий',
    role: 'Тестовий аудитор (захищений)',
    factory: 'all',
    phone: '',
    email: 'test@hlibni.com.ua',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'auditor-1',
    fullName: 'Мольченко Віктор',
    role: 'Провідний аудитор мережі / Власник системи',
    factory: 'all',
    phone: '+380671112233',
    email: 'molchenko.viktor@gmail.com',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];
