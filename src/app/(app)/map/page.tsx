'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import {
  Compass,
  ExternalLink,
  Landmark,
  MapPin,
  Navigation,
  Pencil,
  Search,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useLineages, useUpdateLineage } from '@/hooks/use-lineages';
import { usePersons } from '@/hooks/use-persons';
import type { AncestralHall } from '@/types/lineage';
import type { Person } from '@/types/person';
import {
  googleMapsDirectionsUrl,
  parseGoogleMapsCoords,
} from '@/components/person/coords-parser';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

type PinTarget = { kind: 'hall' } | { kind: 'person'; person: Person };

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createPinIcon(L: typeof LeafletNS, kind: 'hall' | 'grave', active = false) {
  const bg = kind === 'hall' ? '#9e231b' : '#0b6850';
  const ring = kind === 'hall' ? '#e6ba5c' : '#d7efe6';
  const size = active ? 38 : 32;
  const symbol =
    kind === 'hall'
      ? '<path d="M12 4L4 9v1h16V9l-8-5zm-6 7v6h2v-6H6zm5 0v6h2v-6h-2zm5 0v6h2v-6h-2zM4 19h16v2H4v-2z" fill="#fff5d6"/>'
      : '<circle cx="12" cy="11" r="4" fill="#fff"/>';

  return L.divIcon({
    className: 'gia-pha-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px 999px 999px 4px;transform:rotate(-45deg);background:${bg};border:2.5px solid ${ring};box-shadow:0 6px 16px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="${Math.round(size * 0.56)}" height="${Math.round(size * 0.56)}" style="transform:rotate(45deg);">${symbol}</svg></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

function MapContent() {
  const searchParams = useSearchParams();
  const initialLineageParam = parseInt(searchParams.get('lineage_id') ?? '0', 10);

  const { data: lineages, isLoading: lineagesLoading } = useLineages();
  const [selectedLineageId, setSelectedLineageId] = useState<number>(
    Number.isFinite(initialLineageParam) && initialLineageParam > 0 ? initialLineageParam : 0,
  );

  const effectiveLineageId = useMemo(() => {
    if (selectedLineageId > 0) return selectedLineageId;
    return lineages?.[0]?.id ?? 0;
  }, [selectedLineageId, lineages]);

  const lineage = useMemo(
    () => lineages?.find((l) => l.id === effectiveLineageId) ?? null,
    [lineages, effectiveLineageId],
  );

  const { data: personsRes } = usePersons(effectiveLineageId, { per_page: 500 });
  const updateLineage = useUpdateLineage();
  const queryClient = useQueryClient();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapInstanceRef = useRef<LeafletNS.Map | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [tileOffline, setTileOffline] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pinned' | 'unpinned'>('all');
  const [search, setSearch] = useState('');

  // Inline / quick pin editor state
  const [editingTarget, setEditingTarget] = useState<PinTarget | null>(null);
  const [quickPinModalOpen, setQuickPinModalOpen] = useState(false);
  const [formPlace, setFormPlace] = useState('');
  const [formLat, setFormLat] = useState('');
  const [formLng, setFormLng] = useState('');
  const [formNote, setFormNote] = useState('');
  const [quickPaste, setQuickPaste] = useState('');
  const [saving, setSaving] = useState(false);

  const ready = effectiveLineageId > 0;

  const ancestralHall = useMemo<AncestralHall>(() => {
    const raw = lineage?.settings?.ancestral_hall;
    return raw && typeof raw === 'object' ? (raw as AncestralHall) : {};
  }, [lineage]);

  const deceasedPersons = useMemo(
    () => (personsRes?.data ?? []).filter((p) => !p.is_alive),
    [personsRes?.data],
  );

  const pinnedGraves = useMemo(
    () =>
      deceasedPersons.filter((p) => p.burial_latitude != null && p.burial_longitude != null),
    [deceasedPersons],
  );

  const unpinnedGraves = useMemo(
    () =>
      deceasedPersons.filter((p) => p.burial_latitude == null || p.burial_longitude == null),
    [deceasedPersons],
  );

  const filteredDeceased = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deceasedPersons.filter((p) => {
      const hasCoords = p.burial_latitude != null && p.burial_longitude != null;
      if (filter === 'pinned' && !hasCoords) return false;
      if (filter === 'unpinned' && hasCoords) return false;
      if (!q) return true;
      const name = (
        p.full_name || [p.ho, p.ten_dem, p.ten].filter(Boolean).join(' ')
      ).toLowerCase();
      const place = (p.burial_place || '').toLowerCase();
      return name.includes(q) || place.includes(q);
    });
  }, [deceasedPersons, filter, search]);

  // Dynamically load Leaflet on the client only (never SSR!)
  useEffect(() => {
    if (!ready || !mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    let cancelled = false;

    async function initMap() {
      const leafletMod = await import('leaflet');
      if (cancelled || !mapContainerRef.current) return;

      const L = leafletMod.default ?? leafletMod;
      leafletRef.current = L;

      const map = L.map(mapContainerRef.current, {
        center: [20.85, 105.85],
        zoom: 6,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      });

      tileLayer.on('tileerror', () => {
        setTileOffline(true);
      });
      tileLayer.on('tileload', () => {
        setTileOffline(false);
      });
      tileLayer.addTo(map);

      const layer = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      markersLayerRef.current = layer;
      setMapReady(true);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersLayerRef.current = null;
        setMapReady(false);
      }
    };
  }, [ready]);

  // Click on map while editing a pin target
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    function onMapClick(e: LeafletNS.LeafletMouseEvent) {
      if (!editingTarget) return;
      setFormLat(e.latlng.lat.toFixed(6));
      setFormLng(e.latlng.lng.toFixed(6));
      toast.info(`Đã chọn tọa độ: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`);
    }

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [editingTarget, mapReady]);

  // Sync markers whenever hall or graves change
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!L || !map || !layer || !mapReady) return;

    layer.clearLayers();
    const bounds: LeafletNS.LatLngExpression[] = [];

    if (ancestralHall.latitude != null && ancestralHall.longitude != null) {
      const lat = Number(ancestralHall.latitude);
      const lng = Number(ancestralHall.longitude);
      bounds.push([lat, lng]);
      const hallName = escapeHtml(ancestralHall.name || lineage?.name || 'Từ đường');
      const hallAddr = ancestralHall.address ? escapeHtml(ancestralHall.address) : '';
      L.marker([lat, lng], { icon: createPinIcon(L, 'hall') })
        .addTo(layer)
        .bindPopup(
          `<div style="min-width:190px;font-family:inherit;">
            <div style="font-size:11px;font-weight:700;color:#9e231b;text-transform:uppercase;">Nhà thờ họ / Từ đường</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${hallName}</div>
            ${hallAddr ? `<div style="font-size:12px;color:#555;margin-top:3px;">${hallAddr}</div>` : ''}
            <a href="${googleMapsDirectionsUrl(lat, lng)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;padding:4px 10px;border-radius:6px;background:#0b6850;color:#fff;font-size:12px;text-decoration:none;">Chỉ đường Google Maps ↗</a>
          </div>`,
        );
    }

    for (const p of pinnedGraves) {
      const lat = Number(p.burial_latitude);
      const lng = Number(p.burial_longitude);
      bounds.push([lat, lng]);
      const name = escapeHtml(
        p.full_name || [p.ho, p.ten_dem, p.ten].filter(Boolean).join(' '),
      );
      const genText = p.generation_number ? ` · Đời ${p.generation_number}` : '';
      const place = p.burial_place ? escapeHtml(p.burial_place) : '';
      L.marker([lat, lng], { icon: createPinIcon(L, 'grave') })
        .addTo(layer)
        .bindPopup(
          `<div style="min-width:190px;font-family:inherit;">
            <div style="font-size:11px;font-weight:700;color:#0b6850;text-transform:uppercase;">Mộ phần tổ tiên${genText}</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${name}</div>
            ${place ? `<div style="font-size:12px;color:#555;margin-top:3px;">${place}</div>` : ''}
            <a href="${googleMapsDirectionsUrl(lat, lng)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;padding:4px 10px;border-radius:6px;background:#0b6850;color:#fff;font-size:12px;text-decoration:none;">Chỉ đường Google Maps ↗</a>
          </div>`,
        );
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [44, 44], maxZoom: 16 });
    }
  }, [ancestralHall, pinnedGraves, lineage?.name, mapReady]);

  function openEditHall() {
    setEditingTarget({ kind: 'hall' });
    setFormPlace(ancestralHall.address || lineage?.origin_location || '');
    setFormLat(ancestralHall.latitude != null ? String(ancestralHall.latitude) : '');
    setFormLng(ancestralHall.longitude != null ? String(ancestralHall.longitude) : '');
    setFormNote(ancestralHall.name || `Nhà thờ ${lineage?.name || ''}`);
    setQuickPaste('');
  }

  function openEditPerson(person: Person, openAsModal = false) {
    setEditingTarget({ kind: 'person', person });
    setFormPlace(person.burial_place || '');
    setFormLat(person.burial_latitude != null ? String(person.burial_latitude) : '');
    setFormLng(person.burial_longitude != null ? String(person.burial_longitude) : '');
    setFormNote('');
    setQuickPaste('');
    if (openAsModal) {
      setQuickPinModalOpen(true);
    } else if (person.burial_latitude != null && person.burial_longitude != null) {
      mapInstanceRef.current?.setView(
        [Number(person.burial_latitude), Number(person.burial_longitude)],
        16,
      );
    }
  }

  function handleQuickPasteCoords(val: string) {
    setQuickPaste(val);
    const parsed = parseGoogleMapsCoords(val);
    if (parsed) {
      setFormLat(parsed.lat.toFixed(6));
      setFormLng(parsed.lng.toFixed(6));
      mapInstanceRef.current?.setView([parsed.lat, parsed.lng], 16);
      toast.success('Đã tách tọa độ GPS từ đường dẫn Google Maps');
    }
  }

  async function handleSavePin() {
    if (!editingTarget) return;
    const lat = formLat.trim() ? parseFloat(formLat) : null;
    const lng = formLng.trim() ? parseFloat(formLng) : null;
    if (
      (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))
    ) {
      toast.error('Tọa độ vĩ độ / kinh độ không hợp lệ');
      return;
    }

    setSaving(true);
    try {
      if (editingTarget.kind === 'hall') {
        await updateLineage.mutateAsync({
          id: effectiveLineageId,
          payload: {
            settings: {
              ...(lineage?.settings ?? {}),
              ancestral_hall: {
                name: formNote.trim() || `Nhà thờ ${lineage?.name || ''}`,
                address: formPlace.trim(),
                latitude: lat,
                longitude: lng,
              },
            },
          },
        });
        toast.success('Đã lưu vị trí Nhà thờ họ / Từ đường');
      } else {
        const res = await fetch(`/api/proxy/persons/${editingTarget.person.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            person: {
              burial_place: formPlace.trim() || null,
              burial_latitude: lat,
              burial_longitude: lng,
            },
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error || `Lỗi ${res.status}`);
        }
        await queryClient.invalidateQueries({ queryKey: ['persons'] });
        await queryClient.invalidateQueries({ queryKey: ['person', editingTarget.person.id] });
        await queryClient.invalidateQueries({ queryKey: ['family-tree', effectiveLineageId] });
        toast.success(
          `Đã cập nhật vị trí mộ phần: ${editingTarget.person.full_name || editingTarget.person.ten}`,
        );
      }
      setEditingTarget(null);
      setQuickPinModalOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không thể lưu tọa độ');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bản Đồ Nhà Thờ Họ &amp; Mộ Phần</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lưu tọa độ GPS Từ đường và mộ phần các cụ để con cháu dễ dàng chỉ đường Google Maps mỗi
            dịp Thanh Minh, Tết Nguyên Đán &amp; ngày giỗ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lineagesLoading ? (
            <Skeleton className="h-9 w-56" />
          ) : (
            <Select
              value={effectiveLineageId > 0 ? String(effectiveLineageId) : ''}
              onValueChange={(v) => setSelectedLineageId(parseInt(v, 10))}
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Chọn dòng họ" />
              </SelectTrigger>
              <SelectContent>
                {lineages?.map((l) => (
                  <SelectItem key={l.id} value={String(l.id)}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {ready && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={openEditHall}>
              <Landmark className="h-3.5 w-3.5 text-red-700" />
              Gắn vị trí Từ đường
            </Button>
          )}
        </div>
      </div>

      {!ready ? (
        <div className="rounded-2xl border border-dashed py-16 text-center text-sm text-muted-foreground">
          Chọn hoặc tạo gia phả trước để quản lý bản đồ mộ phần và Từ đường.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Map + Inline Pin Editor */}
          <div className="space-y-4 lg:col-span-7">
            {tileOffline && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Không thể tải bản đồ nền OpenStreetMap (đang ngoại tuyến hoặc bị chặn mạng). Tọa
                  độ GPS và danh sách mộ phần bên dưới vẫn hoạt động bình thường.
                </span>
              </div>
            )}

            <Card className="gap-0 overflow-hidden border py-0 shadow-sm">
              <div className="relative h-[440px] w-full sm:h-[520px]">
                <div ref={mapContainerRef} className="z-0 h-full w-full" />
                {editingTarget && !quickPinModalOpen && (
                  <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] flex justify-center">
                    <div className="rounded-full bg-[#0b6850] px-4 py-1.5 text-xs font-medium text-white shadow-lg">
                      Bấm trực tiếp lên bản đồ để chọn tọa độ cho{' '}
                      {editingTarget.kind === 'hall'
                        ? 'Nhà thờ họ'
                        : editingTarget.person.full_name || editingTarget.person.ten}
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Inline Coordinate Editor */}
            {editingTarget && !quickPinModalOpen && (
              <Card className="border-primary/30 bg-emerald-50/40 shadow-sm dark:bg-emerald-950/20">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Compass className="h-4 w-4 text-primary" />
                    {editingTarget.kind === 'hall'
                      ? 'Cập nhật tọa độ Nhà thờ họ / Từ đường'
                      : `Gắn vị trí mộ phần — ${editingTarget.person.full_name || editingTarget.person.ten}`}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Bấm thẳng lên bản đồ phía trên, hoặc dán link Google Maps (hỗ trợ{' '}
                    <code>@lat,lng</code>, <code>q=lat,lng</code>, <code>!3dLAT!4dLNG</code>, hoặc{' '}
                    <code>lat, lng</code>).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Dán link Google Maps hoặc cặp tọa độ (tự động tách)
                    </Label>
                    <Input
                      className="h-8 bg-background text-xs"
                      placeholder="VD: https://www.google.com/maps/@20.512345,106.456789,17z hoặc 20.5123, 106.4567"
                      value={quickPaste}
                      onChange={(e) => handleQuickPasteCoords(e.target.value)}
                    />
                  </div>

                  {editingTarget.kind === 'hall' && (
                    <div className="space-y-1">
                      <Label className="text-xs">Tên Nhà thờ họ / Từ đường</Label>
                      <Input
                        className="h-8 bg-background text-xs"
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="VD: Từ đường Đại Tôn họ Nguyễn"
                      />
                    </div>
                  )}

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="space-y-1 sm:col-span-3">
                      <Label className="text-xs">
                        {editingTarget.kind === 'hall'
                          ? 'Địa chỉ Từ đường'
                          : 'Tên nghĩa trang / Nơi an táng'}
                      </Label>
                      <Input
                        className="h-8 bg-background text-xs"
                        value={formPlace}
                        onChange={(e) => setFormPlace(e.target.value)}
                        placeholder="VD: Nghĩa trang Thụy Phong, Thái Thụy, Thái Bình"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Vĩ độ (Latitude)</Label>
                      <Input
                        className="h-8 bg-background font-mono text-xs"
                        value={formLat}
                        onChange={(e) => setFormLat(e.target.value)}
                        placeholder="20.512345"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Kinh độ (Longitude)</Label>
                      <Input
                        className="h-8 bg-background font-mono text-xs"
                        value={formLng}
                        onChange={(e) => setFormLng(e.target.value)}
                        placeholder="106.456789"
                      />
                    </div>
                    <div className="flex items-end gap-1.5">
                      <Button
                        size="sm"
                        className="h-8 flex-1 text-xs"
                        disabled={saving}
                        onClick={handleSavePin}
                      >
                        {saving ? 'Đang lưu...' : 'Lưu vị trí'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => setEditingTarget(null)}
                      >
                        Hủy
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right List Panel: Ancestral Hall + Deceased Graves */}
          <div className="space-y-4 lg:col-span-5">
            {/* Ancestral Hall Card */}
            <Card className="border-red-200/70 bg-gradient-to-br from-red-50/40 to-card shadow-sm dark:from-red-950/20">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Landmark className="h-4 w-4 text-red-700" />
                    Nhà thờ họ / Từ đường
                  </CardTitle>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={openEditHall}
                  >
                    <Pencil className="h-3 w-3" />
                    Sửa
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="text-xs">
                {ancestralHall.latitude != null && ancestralHall.longitude != null ? (
                  <div className="space-y-2">
                    <p className="font-semibold text-foreground">
                      {ancestralHall.name || `Từ đường ${lineage?.name}`}
                    </p>
                    {ancestralHall.address && (
                      <p className="text-muted-foreground">{ancestralHall.address}</p>
                    )}
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {Number(ancestralHall.latitude).toFixed(6)},{' '}
                      {Number(ancestralHall.longitude).toFixed(6)}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-xs"
                        onClick={() =>
                          mapInstanceRef.current?.setView(
                            [Number(ancestralHall.latitude), Number(ancestralHall.longitude)],
                            16,
                          )
                        }
                      >
                        <MapPin className="h-3 w-3 text-red-700" />
                        Xem trên bản đồ
                      </Button>
                      <Button asChild size="sm" className="h-7 gap-1 text-xs">
                        <a
                          href={googleMapsDirectionsUrl(
                            Number(ancestralHall.latitude),
                            Number(ancestralHall.longitude),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Navigation className="h-3 w-3" />
                          Chỉ đường Google Maps
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-muted-foreground">
                    <p>Chưa gắn tọa độ GPS cho Nhà thờ họ.</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={openEditHall}
                    >
                      Gắn vị trí Từ đường ngay
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Ancestor Graves List */}
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-primary" />
                    Mộ phần tổ tiên ({pinnedGraves.length}/{deceasedPersons.length} đã gắn GPS)
                  </CardTitle>
                  {unpinnedGraves.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => openEditPerson(unpinnedGraves[0], true)}
                    >
                      Gắn nhanh ({unpinnedGraves.length})
                    </Button>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      className="h-8 pl-8 text-xs"
                      placeholder="Tìm theo tên cụ hoặc nghĩa trang..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex rounded-lg border bg-muted/40 p-0.5 text-[11px]">
                    {(
                      [
                        ['all', 'Tất cả'],
                        ['pinned', 'Có GPS'],
                        ['unpinned', 'Chưa gắn'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFilter(id)}
                        className={`rounded-md px-2 py-1 font-medium transition-colors ${
                          filter === id
                            ? 'bg-background text-foreground shadow-2xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredDeceased.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Không có cụ đã khuất nào khớp bộ lọc.
                  </p>
                ) : (
                  <ul className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
                    {filteredDeceased.map((p) => {
                      const hasCoords = p.burial_latitude != null && p.burial_longitude != null;
                      const name =
                        p.full_name || [p.ho, p.ten_dem, p.ten].filter(Boolean).join(' ');
                      const initials = [p.ho, p.ten]
                        .filter(Boolean)
                        .map((s) => s![0])
                        .join('');

                      return (
                        <li
                          key={p.id}
                          className="rounded-xl border bg-background/80 p-3 text-xs transition-colors hover:bg-muted/30"
                        >
                          <div className="flex items-start gap-2.5">
                            <Avatar className="h-8 w-8 shrink-0">
                              {p.avatar && <AvatarImage src={p.avatar} alt={name} />}
                              <AvatarFallback className="text-xs font-semibold">
                                {initials || '?'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <Link
                                  href={`/person/${p.id}`}
                                  className="font-semibold text-foreground hover:text-primary hover:underline"
                                >
                                  {name}
                                </Link>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] ${
                                    hasCoords
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  {hasCoords ? 'Đã gắn GPS' : 'Chưa có GPS'}
                                </Badge>
                              </div>
                              <p className="mt-0.5 text-muted-foreground">
                                {p.burial_place || 'Chưa ghi địa chỉ an táng'}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 gap-1 px-2 text-[11px]"
                                  onClick={() => openEditPerson(p, false)}
                                >
                                  <MapPin className="h-3 w-3" />
                                  {hasCoords ? 'Sửa tọa độ' : 'Gắn vị trí'}
                                </Button>
                                {hasCoords && (
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="secondary"
                                    className="h-6 gap-1 bg-primary/10 px-2 text-[11px] text-primary hover:bg-primary/15"
                                  >
                                    <a
                                      href={googleMapsDirectionsUrl(
                                        Number(p.burial_latitude),
                                        Number(p.burial_longitude),
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <Navigation className="h-3 w-3" />
                                      Chỉ đường
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Quick Pin Modal for Unpinned Deceased Members */}
      <Dialog
        open={quickPinModalOpen && editingTarget?.kind === 'person'}
        onOpenChange={(o) => {
          setQuickPinModalOpen(o);
          if (!o) setEditingTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              Gắn nhanh vị trí mộ phần
            </DialogTitle>
            <DialogDescription>
              Chọn thành viên đã khuất chưa có tọa độ và dán link Google Maps hoặc nhập tọa độ GPS.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {unpinnedGraves.length > 0 && editingTarget?.kind === 'person' && (
              <div className="space-y-1">
                <Label className="text-xs">Thành viên đã khuất</Label>
                <Select
                  value={String(editingTarget.person.id)}
                  onValueChange={(v) => {
                    const next = deceasedPersons.find((p) => p.id === parseInt(v, 10));
                    if (next) openEditPerson(next, true);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {unpinnedGraves.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Dán link Google Maps (tự động tách tọa độ)</Label>
              <Input
                value={quickPaste}
                onChange={(e) => handleQuickPasteCoords(e.target.value)}
                placeholder="VD: https://www.google.com/maps/@20.512345,106.456789,17z"
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Nơi an táng / Nghĩa trang</Label>
              <Input
                value={formPlace}
                onChange={(e) => setFormPlace(e.target.value)}
                placeholder="VD: Nghĩa trang nhân dân xã..."
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Vĩ độ (Latitude)</Label>
                <Input
                  value={formLat}
                  onChange={(e) => setFormLat(e.target.value)}
                  placeholder="20.512345"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Kinh độ (Longitude)</Label>
                <Input
                  value={formLng}
                  onChange={(e) => setFormLng(e.target.value)}
                  placeholder="106.456789"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setQuickPinModalOpen(false);
                setEditingTarget(null);
              }}
            >
              Hủy
            </Button>
            <Button type="button" disabled={saving} onClick={handleSavePin}>
              {saving ? 'Đang lưu...' : 'Lưu vị trí'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-[460px] w-full rounded-xl" />
        </div>
      }
    >
      <MapContent />
    </Suspense>
  );
}
