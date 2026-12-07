/**
 * Geolocation utility for automatically detecting, recording and displaying
 * GPS coordinates of retail outlets during audits.
 */

export interface GeoLocationCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number; // Accuracy in meters (e.g. 5, 12, 25)
  altitude?: number | null;
  timestamp?: string; // ISO timestamp when location was acquired
  source?: 'device' | 'address' | 'directory'; // Origin of coordinates
}

/**
 * Known coordinate center points for key cities and regional towns in Ukraine
 * Used for instant, 100% offline fallback when network is unavailable or indoors.
 */
export const KNOWN_TOWN_COORDINATES: Record<string, { lat: number; lng: number }> = {
  // Kyiv Region
  'київ': { lat: 50.4501, lng: 30.5234 },
  'нові петрівці': { lat: 50.6231, lng: 30.4489 },
  'старі петрівці': { lat: 50.6558, lng: 30.4131 },
  'вишгород': { lat: 50.5847, lng: 30.4897 },
  'буча': { lat: 50.5517, lng: 30.2198 },
  'ірпінь': { lat: 50.5186, lng: 30.2441 },
  'гостомель': { lat: 50.5694, lng: 30.2644 },
  'бородянка': { lat: 50.6481, lng: 29.9325 },
  'макарів': { lat: 50.4636, lng: 29.8136 },
  'обухів': { lat: 50.1172, lng: 30.6231 },
  'фастів': { lat: 50.0789, lng: 29.9189 },
  'біла церква': { lat: 49.7989, lng: 30.1153 },
  'бориспіль': { lat: 50.3547, lng: 30.9564 },
  'бровари': { lat: 50.5114, lng: 30.7903 },
  'васильків': { lat: 50.1794, lng: 30.3161 },
  'боярка': { lat: 50.3292, lng: 30.2889 },
  'димер': { lat: 50.7833, lng: 30.3167 },
  'переяслав': { lat: 50.0658, lng: 31.4458 },
  'яготин': { lat: 50.2583, lng: 31.7778 },
  'катюжанка': { lat: 50.7833, lng: 30.1333 },
  'литвинівка': { lat: 50.7511, lng: 30.2522 },
  'десна': { lat: 50.9272, lng: 30.7583 },
  'коцюбинське': { lat: 50.4908, lng: 30.3347 },
  'велика димерка': { lat: 50.5908, lng: 30.9083 },
  'красилівка': { lat: 50.5192, lng: 30.9167 },
  'лебедівка': { lat: 50.6861, lng: 30.5222 },
  'зазим\'є': { lat: 50.5739, lng: 30.6853 },
  'жукин': { lat: 50.8167, lng: 30.6833 },
  'шпитьки': { lat: 50.4167, lng: 30.1333 },
  'петрушки': { lat: 50.4167, lng: 30.1667 },
  'гаврилівка': { lat: 50.6833, lng: 30.2167 },
  'требухів': { lat: 50.4833, lng: 30.8986 },
  'білогородка': { lat: 50.3986, lng: 30.2319 },
  'микуличі': { lat: 50.5667, lng: 30.0500 },
  'козаровичі': { lat: 50.7333, lng: 30.3667 },
  'калита': { lat: 50.7500, lng: 31.0167 },
  'горенка': { lat: 50.5583, lng: 30.3167 },
  'дмитрівка': { lat: 50.4500, lng: 30.1833 },
  'ворзель': { lat: 50.5167, lng: 30.1500 },
  'бабинці': { lat: 50.6167, lng: 30.0333 },
  'козинці': { lat: 50.5000, lng: 30.0667 },
  'гореничі': { lat: 50.4222, lng: 30.2111 },
  'богданівка': { lat: 50.6278, lng: 30.9111 },
  'воропаїв': { lat: 50.7667, lng: 30.6500 },
  'хотянівка': { lat: 50.6083, lng: 30.5583 },
  'дзвінкове': { lat: 50.2833, lng: 30.0500 },
  'немішаєве': { lat: 50.5667, lng: 30.0833 },
  'немішаєво': { lat: 50.5667, lng: 30.0833 },

  // Ivano-Frankivsk Region
  'івано-франківськ': { lat: 48.9226, lng: 24.7111 },
  'калуш': { lat: 49.0436, lng: 24.3606 },
  'коломия': { lat: 48.5306, lng: 25.0403 },
  'бурштин': { lat: 49.2608, lng: 24.6300 },
  'галич': { lat: 49.1247, lng: 24.7297 },
  'надвірна': { lat: 48.6319, lng: 24.5858 },
  'делятин': { lat: 48.5283, lng: 24.6294 },
  'богородчани': { lat: 48.8111, lng: 24.5361 },
  'болехів': { lat: 49.0667, lng: 23.8667 },
  'яремче': { lat: 48.4594, lng: 24.5564 },
  'долина': { lat: 48.9747, lng: 24.0131 },
  'тлумач': { lat: 48.8611, lng: 24.9972 },
  'косів': { lat: 48.3167, lng: 25.0833 },
  'обертин': { lat: 48.6944, lng: 25.1778 },
  'тисмениця': { lat: 48.9000, lng: 24.8500 },
  'дзвиняч': { lat: 48.7500, lng: 24.4333 },
  'верховина': { lat: 48.1556, lng: 24.8292 },
  'ворохта': { lat: 48.2917, lng: 24.5625 },
  'загвіздя': { lat: 48.9333, lng: 24.6667 },

  // Berdychiv / Zhytomyr Region
  'бердичів': { lat: 49.8978, lng: 28.5833 },
  'житомир': { lat: 50.2547, lng: 28.6587 },
  'гришківці': { lat: 49.9306, lng: 28.5889 },
  'любар': { lat: 49.9231, lng: 27.7558 },
  'новогуйвинське': { lat: 50.2039, lng: 28.6811 },
  'озерне': { lat: 50.1833, lng: 28.7333 },
  'половецьке': { lat: 49.9833, lng: 28.6833 },
  'ружин': { lat: 49.7222, lng: 29.2278 },
  'чуднів': { lat: 49.9575, lng: 28.1814 },
  'малин': { lat: 50.7719, lng: 29.2389 },
  'козятин': { lat: 49.7153, lng: 28.8356 },
  'звягель': { lat: 50.5878, lng: 27.6272 },
  'новоград-волинський': { lat: 50.5878, lng: 27.6272 },
  'черняхів': { lat: 50.4556, lng: 28.6639 },

  // Volyn Region (Lutsk)
  'луцьк': { lat: 50.7472, lng: 25.3254 },
  'ковель': { lat: 51.2167, lng: 24.7167 },
  'володимир': { lat: 50.8483, lng: 24.3219 },
  'володимир-волинський': { lat: 50.8483, lng: 24.3219 },
  'горохів': { lat: 50.4994, lng: 24.7633 },
  'любомль': { lat: 51.2239, lng: 24.0322 },
  'рожище': { lat: 50.9125, lng: 25.2678 },
  'війниця': { lat: 50.7667, lng: 24.7833 },
  'затурці': { lat: 50.7833, lng: 24.8333 },
  'колки': { lat: 51.0833, lng: 25.8667 },
  'маневичі': { lat: 51.2961, lng: 25.5508 },
  'мар\'янівка': { lat: 50.4500, lng: 24.8167 },
  'олика': { lat: 50.7167, lng: 25.8167 },
  'острожець': { lat: 50.6667, lng: 25.5500 },
  'переспа': { lat: 51.0167, lng: 25.1667 },
  'торчин': { lat: 50.7667, lng: 25.0000 },
  'ківерці': { lat: 50.8336, lng: 25.4619 },
  'нововолинськ': { lat: 50.7292, lng: 24.1611 },
  'шацьк': { lat: 51.4883, lng: 23.9317 },
  'ратне': { lat: 51.6667, lng: 24.5333 },
  'камінь-каширський': { lat: 51.6250, lng: 24.9611 }
};

/**
 * Clean up store names and raw addresses for accurate geocoding query
 */
export function cleanAddressForGeocoding(
  rawAddress: string,
  rawCity?: string
): { query: string; fallbackCityQuery: string } {
  let clean = rawAddress || '';
  // Remove parenthesized comments like (цех №1), (кіоск), etc.
  clean = clean.replace(/\([^)]*\)/g, ' ');
  // Remove trade point labels like "Кіоск №7", "Магазин №12", "ТТ №5", "Павільйон"
  clean = clean.replace(/(?:Кіоск|Магазин|Павільйон|ТТ|ФМ)\s*№?\s*\d+/gi, ' ');
  clean = clean.replace(/^(?:№\s*\d+|\d+)\s*/gi, ' ');
  clean = clean.replace(/\s+/g, ' ').trim();

  const city = (rawCity || '').trim();
  let query = clean;
  if (city && !clean.toLowerCase().includes(city.toLowerCase())) {
    query = `${city}, ${clean}`;
  }
  return {
    query: query || city || 'Україна',
    fallbackCityQuery: city || 'Україна',
  };
}

/**
 * Geocode retail outlet address automatically via OpenStreetMap Nominatim
 * with instant offline settlement fallback for reliable map placement.
 */
export async function geocodeAddress(
  rawAddress: string,
  rawCity?: string,
  rawStoreName?: string
): Promise<GeoLocationCoordinates | null> {
  const combined = `${rawAddress || ''} ${rawCity || ''} ${rawStoreName || ''}`.trim();
  if (!combined) return null;

  // 1. Check persistent localStorage cache
  const cacheKey = `geo_cache_${combined.toLowerCase().replace(/[^a-zа-яіїєґ0-9]/gi, '_')}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
        return {
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          accuracy: parsed.accuracy || 60,
          timestamp: new Date().toISOString(),
          source: 'address',
        };
      }
    }
  } catch {}

  const { query, fallbackCityQuery } = cleanAddressForGeocoding(
    rawAddress || rawStoreName || '',
    rawCity
  );

  // 2. Online Geocoding via OpenStreetMap Nominatim
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=ua&limit=1`;
      const resp = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
          const coords: GeoLocationCoordinates = {
            latitude: Number(parseFloat(data[0].lat).toFixed(6)),
            longitude: Number(parseFloat(data[0].lon).toFixed(6)),
            accuracy: 45, // street-level accuracy
            timestamp: new Date().toISOString(),
            source: 'address',
          };
          try {
            localStorage.setItem(cacheKey, JSON.stringify(coords));
          } catch {}
          return coords;
        }
      }
    } catch (netErr) {
      console.warn('Nominatim street geocoding skipped:', netErr);
    }

    // Try fallback city query if specific street wasn't matched
    if (fallbackCityQuery && fallbackCityQuery !== query && fallbackCityQuery !== 'Україна') {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);

        const cityUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fallbackCityQuery + ', Україна')}&countrycodes=ua&limit=1`;
        const resp2 = await fetch(cityUrl, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (resp2.ok) {
          const data2 = await resp2.json();
          if (Array.isArray(data2) && data2.length > 0 && data2[0].lat && data2[0].lon) {
            const coords: GeoLocationCoordinates = {
              latitude: Number(parseFloat(data2[0].lat).toFixed(6)),
              longitude: Number(parseFloat(data2[0].lon).toFixed(6)),
              accuracy: 250, // settlement-level accuracy
              timestamp: new Date().toISOString(),
              source: 'address',
            };
            try {
              localStorage.setItem(cacheKey, JSON.stringify(coords));
            } catch {}
            return coords;
          }
        }
      } catch {}
    }
  }

  // 3. Instant offline fallback via regional settlement coordinates
  const lower = combined.toLowerCase();
  for (const [townName, center] of Object.entries(KNOWN_TOWN_COORDINATES)) {
    if (lower.includes(townName)) {
      const coords: GeoLocationCoordinates = {
        latitude: center.lat,
        longitude: center.lng,
        accuracy: 350,
        timestamp: new Date().toISOString(),
        source: 'address',
      };
      try {
        localStorage.setItem(cacheKey, JSON.stringify(coords));
      } catch {}
      return coords;
    }
  }

  return null;
}

/**
 * Check if browser/environment supports HTML5 Geolocation API
 */
export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator && !!navigator.geolocation;
}

/**
 * Request device GPS coordinates with high accuracy and fallback to network location
 */
export async function getCurrentCoordinates(
  customOptions?: PositionOptions
): Promise<GeoLocationCoordinates> {
  if (!isGeolocationSupported()) {
    throw new Error('Геолокація не підтримується цим браузером чи пристроєм');
  }

  const defaultHighAccuracyOptions: PositionOptions = {
    enableHighAccuracy: true,
    timeout: 9000,
    maximumAge: 60000, // cache up to 1 min
    ...customOptions,
  };

  const getPositionPromise = (opts: PositionOptions): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, opts);
    });
  };

  try {
    // Attempt 1: High accuracy GPS
    const position = await getPositionPromise(defaultHighAccuracyOptions);
    return mapPositionToCoordinates(position);
  } catch (firstErr: unknown) {
    const geoErr = firstErr as GeolocationPositionError;
    // If permission was explicitly denied, don't retry, throw user-friendly error
    if (geoErr && geoErr.code === 1 /* PERMISSION_DENIED */) {
      throw new Error('Доступ до геопозиції відхилено. Будь ласка, дозвольте геолокацію в налаштуваннях браузера.');
    }

    // Attempt 2: Low power / cell / wifi fallback with shorter timeout if high accuracy timed out or was unavailable
    try {
      const fallbackOptions: PositionOptions = {
        enableHighAccuracy: false,
        timeout: 6000,
        maximumAge: 180000,
      };
      const fallbackPosition = await getPositionPromise(fallbackOptions);
      return mapPositionToCoordinates(fallbackPosition);
    } catch (secondErr: unknown) {
      const err = secondErr as GeolocationPositionError;
      if (err && err.code === 1) {
        throw new Error('Доступ до геопозиції заборонено в браузері');
      }
      if (err && err.code === 3 /* TIMEOUT */) {
        throw new Error('Перевищено час очікування відповіді GPS супутників');
      }
      throw new Error('Не вдалося визначити місцезнаходження (GPS сигнал недоступний)');
    }
  }
}

function mapPositionToCoordinates(position: GeolocationPosition): GeoLocationCoordinates {
  return {
    latitude: Number(position.coords.latitude.toFixed(6)),
    longitude: Number(position.coords.longitude.toFixed(6)),
    accuracy: position.coords.accuracy ? Math.round(position.coords.accuracy) : undefined,
    altitude: position.coords.altitude ? Math.round(position.coords.altitude) : null,
    timestamp: new Date(position.timestamp || Date.now()).toISOString(),
    source: 'device',
  };
}

/**
 * Format coordinates for human display (e.g. "50.450123, 30.523412")
 */
export function formatCoordinates(
  lat?: number | null,
  lon?: number | null,
  decimals = 5
): string {
  if (typeof lat !== 'number' || typeof lon !== 'number' || isNaN(lat) || isNaN(lon)) {
    return '';
  }
  return `${lat.toFixed(decimals)}, ${lon.toFixed(decimals)}`;
}

/**
 * Formats accuracy in meters for display (e.g. "±8 м")
 */
export function formatGpsAccuracy(accuracy?: number | null): string {
  if (typeof accuracy !== 'number' || isNaN(accuracy)) return '';
  return `±${Math.round(accuracy)} м`;
}

/**
 * Generate Google Maps navigation/view URL
 */
export function getGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

/**
 * Haversine formula to compute distance in meters between two GPS coordinates
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
