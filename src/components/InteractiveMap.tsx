import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapPin,
  Layers,
  Crosshair,
  Maximize2,
  Minimize2,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import { getGoogleMapsUrl, formatCoordinates, formatGpsAccuracy } from '../utils/geolocation';

export interface MapMarkerItem {
  id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  title: string;
  storeNumber?: string;
  subtitle?: string;
  factory?: string;
  city?: string;
  address?: string;
  date?: string;
  time?: string;
  auditorName?: string;
  score?: number;
  maxScore?: number;
  percentage?: number;
  status?: string;
  onViewDetail?: () => void;
}

interface InteractiveMapProps {
  markers?: MapMarkerItem[];
  centerLat?: number;
  centerLng?: number;
  zoom?: number;
  singleStoreMode?: boolean;
  height?: string | number;
  className?: string;
  selectedMarkerId?: string;
  onSelectMarker?: (marker: MapMarkerItem) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  markers = [],
  centerLat,
  centerLng,
  zoom = 15,
  singleStoreMode = false,
  height = '320px',
  className = '',
  selectedMarkerId,
  onSelectMarker,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const accuracyLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [mapType, setMapType] = useState<'street' | 'satellite'>('street');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Determine initial center
  const validMarkers = markers.filter(
    (m) =>
      typeof m.latitude === 'number' &&
      typeof m.longitude === 'number' &&
      !isNaN(m.latitude) &&
      !isNaN(m.longitude)
  );

  const defaultLat = centerLat ?? (validMarkers[0]?.latitude || 50.4501);
  const defaultLng = centerLng ?? (validMarkers[0]?.longitude || 30.5234);

  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  // Initialize Leaflet map instance
  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(containerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: singleStoreMode ? zoom : 12,
        zoomControl: false,
        attributionControl: false,
        touchZoom: true,
        dragging: true,
        tapTolerance: 15,
      });

      // Add zoom control top-right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Add attribution bottom-right
      L.control
        .attribution({ position: 'bottomright', prefix: false })
        .addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OSM</a>')
        .addTo(map);

      const tileUrl =
        mapType === 'satellite'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

      const tile = L.tileLayer(tileUrl, {
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
      }).addTo(map);

      tileLayerRef.current = tile;
      markersLayerRef.current = L.layerGroup().addTo(map);
      accuracyLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;

      // In case container resized on mount
      setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // ResizeObserver to always keep map responsive to container size changes (tab switches, orientation changes)
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Handle map style change (Street vs Satellite)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      mapType === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tile = L.tileLayer(tileUrl, {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c'],
    }).addTo(map);

    tileLayerRef.current = tile;
  }, [mapType]);

  // Markers serialization key to avoid resetting viewport on marker selection
  const markersKey = validMarkers.map((m) => m.id).join(',');

  // Update Markers & Bounds
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markerGroup = markersLayerRef.current;
    const accuracyGroup = accuracyLayerRef.current;
    if (!map || !markerGroup || !accuracyGroup) return;

    markerGroup.clearLayers();
    accuracyGroup.clearLayers();
    markersRef.current.clear();

    if (validMarkers.length === 0) return;

    const leafletBounds = L.latLngBounds([]);

    validMarkers.forEach((item) => {
      const latLng = L.latLng(item.latitude, item.longitude);
      leafletBounds.extend(latLng);

      // Score-based coloring
      const pct = typeof item.percentage === 'number' ? item.percentage : 100;
      let badgeColor = 'bg-blue-600 text-white';
      let pinColor = '#2563eb';
      if (pct >= 90) {
        badgeColor = 'bg-emerald-600 text-white';
        pinColor = '#059669';
      } else if (pct >= 80) {
        badgeColor = 'bg-blue-600 text-white';
        pinColor = '#2563eb';
      } else if (pct >= 60) {
        badgeColor = 'bg-amber-500 text-white';
        pinColor = '#d97706';
      } else {
        badgeColor = 'bg-rose-600 text-white';
        pinColor = '#e11d48';
      }

      const isSelected = selectedMarkerId === item.id;

      // Custom HTML Pin DivIcon
      const pinHtml = `
        <div class="relative flex flex-col items-center group cursor-pointer" style="transform: translate(-50%, -100%);">
          <div class="px-2 py-0.5 rounded-full text-2xs font-bold font-mono shadow-md border border-white whitespace-nowrap flex items-center gap-1 ${badgeColor} ${
        isSelected ? 'ring-3 ring-blue-400 scale-110 z-30' : 'hover:scale-105'
      }">
            <span>${item.storeNumber || 'ТТ'}</span>
            ${typeof item.percentage === 'number' ? `<span>${item.percentage}%</span>` : ''}
          </div>
          <div class="w-3 h-3 rotate-45 border-r border-b border-white -mt-1.5" style="background-color: ${pinColor};"></div>
          <div class="w-2 h-2 rounded-full bg-slate-900/30 blur-[1px] mt-0.5"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: pinHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker(latLng, { icon: customIcon }).addTo(markerGroup);
      markersRef.current.set(item.id, marker);

      // Accuracy circle
      if (item.accuracy && item.accuracy > 0 && item.accuracy <= 500) {
        L.circle(latLng, {
          radius: item.accuracy,
          color: pinColor,
          weight: 1.5,
          opacity: 0.6,
          fillColor: pinColor,
          fillOpacity: 0.1,
        }).addTo(accuracyGroup);
      }

      // Popup card content
      const popupDiv = document.createElement('div');
      popupDiv.className = 'p-1 text-slate-800 font-sans min-w-[210px] max-w-[260px]';
      popupDiv.innerHTML = `
        <div class="border-b border-slate-100 pb-2 mb-2">
          <div class="text-3xs uppercase tracking-wider font-bold text-blue-700">${item.factory || 'Торгова точка'}</div>
          <div class="font-bold text-xs text-slate-900 leading-snug mt-0.5">${item.title}</div>
          ${item.city ? `<div class="text-2xs text-slate-500 mt-0.5">м. ${item.city}${item.address ? `, ${item.address}` : ''}</div>` : ''}
        </div>
        
        <div class="flex items-center justify-between text-2xs mb-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
          <div>
            <span class="text-slate-500 block text-3xs">Результат аудиту:</span>
            <strong class="font-bold text-sm ${pct >= 90 ? 'text-emerald-700' : pct >= 75 ? 'text-blue-700' : 'text-rose-700'}">${item.score || 0}/${item.maxScore || 100} б. (${pct}%)</strong>
          </div>
          <div class="text-right">
            <span class="text-slate-500 block text-3xs">Дата:</span>
            <span class="font-mono font-medium">${item.date || '-'}</span>
          </div>
        </div>

        <div class="text-3xs text-slate-500 flex items-center justify-between mb-2">
          <span>GPS: ${formatCoordinates(item.latitude, item.longitude, 5)}</span>
          ${item.accuracy ? `<span>${formatGpsAccuracy(item.accuracy)}</span>` : ''}
        </div>

        <div class="flex items-center gap-1.5 pt-1 border-t border-slate-100">
          <button id="view-audit-btn-${item.id}" type="button" class="flex-1 py-1 px-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-2xs text-center cursor-pointer transition-colors shadow-2xs">
            Акт перевірки
          </button>
          <a href="${getGoogleMapsUrl(item.latitude, item.longitude)}" target="_blank" rel="noopener noreferrer" class="py-1 px-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-2xs flex items-center justify-center transition-colors">
            Маршрут ↗
          </a>
        </div>
      `;

      marker.bindPopup(popupDiv, {
        closeButton: true,
        className: 'rounded-2xl overflow-hidden shadow-xl border border-slate-200',
        offset: [0, -18],
      });

      // Attach button listener on popup open
      marker.on('popupopen', () => {
        const btn = document.getElementById(`view-audit-btn-${item.id}`);
        if (btn) {
          btn.onclick = () => {
            if (item.onViewDetail) item.onViewDetail();
            else if (onSelectMarker) onSelectMarker(item);
          };
        }
      });

      marker.on('click', () => {
        if (onSelectMarker) onSelectMarker(item);
      });
    });

    // Auto-fit bounds if multiple stores, or center on single store (only when markers change!)
    if (singleStoreMode && validMarkers.length > 0) {
      map.setView([validMarkers[0].latitude, validMarkers[0].longitude], zoom, {
        animate: true,
      });
    } else if (validMarkers.length > 1) {
      map.fitBounds(leafletBounds, { padding: [40, 40], maxZoom: 16 });
    } else if (validMarkers.length === 1) {
      map.setView([validMarkers[0].latitude, validMarkers[0].longitude], zoom);
    }
  }, [markersKey, singleStoreMode]);

  // Smoothly pan to selected marker and show popup without resetting full view
  useEffect(() => {
    if (!selectedMarkerId || !mapInstanceRef.current) return;
    const target = validMarkers.find((m) => m.id === selectedMarkerId);
    if (!target) return;
    
    mapInstanceRef.current.flyTo([target.latitude, target.longitude], Math.max(mapInstanceRef.current.getZoom(), 15), {
      duration: 0.6,
    });
    
    const marker = markersRef.current.get(selectedMarkerId);
    if (marker) {
      setTimeout(() => {
        marker.openPopup();
      }, 350);
    }
  }, [selectedMarkerId]);

  // Center on current store / first marker
  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (validMarkers.length > 0) {
      const targetLat = centerLat ?? validMarkers[0].latitude;
      const targetLng = centerLng ?? validMarkers[0].longitude;
      map.flyTo([targetLat, targetLng], zoom, { duration: 0.8 });
    }
  };

  const currentLat = centerLat ?? validMarkers[0]?.latitude;
  const currentLng = centerLng ?? validMarkers[0]?.longitude;

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs bg-slate-100 touch-pan-x touch-pan-y ${
        isFullscreen ? 'fixed inset-4 z-50 rounded-2xl shadow-2xl' : ''
      } ${className}`}
      style={{ height: isFullscreen ? 'calc(100vh - 32px)' : height, touchAction: 'pan-x pan-y' }}
    >
      {/* Map Container */}
      <div ref={containerRef} className="w-full h-full" style={{ touchAction: 'pan-x pan-y' }} />

      {/* Top Controls Overlay */}
      <div className="absolute top-3 left-3 z-[400] flex items-center gap-1.5 bg-white/95 backdrop-blur-md px-2 py-1 rounded-xl border border-slate-200/80 shadow-md text-xs font-semibold">
        <button
          type="button"
          onClick={() => setMapType('street')}
          className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
            mapType === 'street'
              ? 'bg-blue-600 text-white font-bold shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Схема
        </button>
        <button
          type="button"
          onClick={() => setMapType('satellite')}
          className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
            mapType === 'satellite'
              ? 'bg-blue-600 text-white font-bold shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Супутник
        </button>
      </div>

      {/* Action Floating Buttons (Center & Fullscreen) */}
      <div className="absolute bottom-3 right-3 z-[400] flex items-center gap-1.5">
        {currentLat && currentLng && (
          <a
            href={getGoogleMapsUrl(currentLat, currentLng)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md text-slate-700 hover:text-blue-700 font-semibold text-2xs border border-slate-200/90 shadow-md transition-all active:scale-95"
            title="Відкрити в Google Maps додатку"
          >
            <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Google Maps</span>
          </a>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          className="p-2 rounded-xl bg-white/95 backdrop-blur-md text-slate-700 hover:text-blue-700 border border-slate-200/90 shadow-md transition-all cursor-pointer active:scale-95"
          title="Сфокусувати на точці"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setIsFullscreen((p) => !p);
            setTimeout(() => {
              mapInstanceRef.current?.invalidateSize();
            }, 100);
          }}
          className="p-2 rounded-xl bg-white/95 backdrop-blur-md text-slate-700 hover:text-blue-700 border border-slate-200/90 shadow-md transition-all cursor-pointer active:scale-95"
          title={isFullscreen ? 'Згорнути карту' : 'Розгорнути на весь екран'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Single Store Coordinates Badge overlay */}
      {singleStoreMode && currentLat && currentLng && (
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-slate-200/90 shadow-md text-2xs flex items-center gap-2">
          <Navigation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="font-mono font-bold text-slate-900">
            {formatCoordinates(currentLat, currentLng, 6)}
          </span>
          {validMarkers[0]?.accuracy && (
            <span className="text-3xs text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
              {formatGpsAccuracy(validMarkers[0].accuracy)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
