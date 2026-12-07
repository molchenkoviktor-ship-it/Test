export interface ChecklistItem {
  id: string; // e.g. "1.1"
  number: string; // "1.1"
  text: string;
  maxScore: number;
  score: number;
  comment: string;
  photos?: string[];
  isActive?: boolean; // If false, question is archived/inactive for historical integrity
  isExcluded?: boolean; // If true, question is not applicable/excluded (e.g. for Kiosk format)
  kioskKey?: 'signage' | 'coffee_machine' | 'fridge' | 'backroom' | string; // Special rule for kiosk format
  excludeReason?: string; // e.g. "Формат ТТ: Кіоск (не оцінюється)"
}

export interface AuditBlock {
  id: number;
  number: string; // "1", "2", ...
  title: string;
  maxScore: number;
  items: ChecklistItem[];
}

export type AuditStatus = 'completed' | 'draft';

export interface AuditRecord {
  id: string;
  factory?: string; // e.g. "ТОВ \"Перший столичний хлібозавод\""
  storeNumber: string; // e.g. "ТТ №14"
  storeName: string; // e.g. "Хрещатик"
  address: string; // e.g. "вул. Хрещатик, 24"
  city: string; // e.g. "Київ"
  isKioskFormat?: boolean; // True if inspected as Kiosk format
  kioskExcludedKeys?: string[]; // e.g. ['signage', 'coffee_machine', 'fridge', 'backroom']
  auditorName: string;
  managerName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: AuditStatus;
  blocks: AuditBlock[];
  totalScore: number;
  totalMax: number; // 100
  percentage: number;
  generalComment?: string;
  correctiveActions?: string;
  // Automatic GPS Geolocation of retail outlet
  latitude?: number; // e.g. 50.450142
  longitude?: number; // e.g. 30.523418
  gpsAccuracy?: number; // accuracy in meters e.g. 10
  gpsRecordedAt?: string; // ISO timestamp when location was fixed
  gpsSource?: 'device' | 'address' | 'directory'; // 'device' (satellite/cell), 'address' (geocoded), 'directory'
  geolocation?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number | null;
    timestamp?: string;
    source?: 'device' | 'address' | 'directory';
  };
  createdAt: string;
  updatedAt: string;
  cloudUpdatedAt?: string;
  hasCloudPhotos?: boolean; // True when Base64 photos are stored separately in audit_photos/{id}
  syncStatus?: 'synced' | 'pending'; // 'pending' when created/saved offline on mobile
  lastSyncedAt?: string; // ISO date of last successful cloud upload
}

export interface OfflineSyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
}

export interface BlockScoreSummary {
  blockId: number;
  blockNumber: string;
  blockTitle: string;
  maxScore: number;
  actualScore: number;
  percentage: number;
}

export interface AuditFilterState {
  searchQuery: string;
  city: string;
  auditor: string;
  gradeTier: string; // 'all' | 'excellent' | 'good' | 'satisfactory' | 'critical'
  startDate: string;
  endDate: string;
  sortBy: 'date-desc' | 'date-asc' | 'score-desc' | 'score-asc' | 'store-asc';
}

export interface AuditorProfile {
  id: string;
  fullName: string;
  role?: string;
  factory?: string;
  phone?: string;
  email?: string;
  createdAt?: string;
}

export interface OnlineAuditorSession {
  sessionId: string;
  name: string;
  role?: string;
  factory?: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  deviceLabel: string;
  lastActive: number;
  isCurrentDevice?: boolean;
}

