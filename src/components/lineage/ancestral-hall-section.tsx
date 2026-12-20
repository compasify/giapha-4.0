'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Compass, ExternalLink, Landmark, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { useUpdateLineage } from '@/hooks/use-lineages';
import type { AncestralHall, Lineage } from '@/types/lineage';
import {
  googleMapsDirectionsUrl,
  parseGoogleMapsCoords,
} from '@/components/person/coords-parser';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface AncestralHallSectionProps {
  lineage: Lineage;
}

export function AncestralHallSection({ lineage }: AncestralHallSectionProps) {
  const hall: AncestralHall =
    lineage.settings?.ancestral_hall && typeof lineage.settings.ancestral_hall === 'object'
      ? lineage.settings.ancestral_hall
      : {};

  const updateLineage = useUpdateLineage();

  const [name, setName] = useState(hall.name ?? `Nhà thờ ${lineage.name}`);
  const [address, setAddress] = useState(hall.address ?? lineage.origin_location ?? '');
  const [lat, setLat] = useState(hall.latitude != null ? String(hall.latitude) : '');
  const [lng, setLng] = useState(hall.longitude != null ? String(hall.longitude) : '');
  const [note, setNote] = useState(hall.note ?? '');
  const [mapsPaste, setMapsPaste] = useState('');

  const parsedLat = lat.trim() ? parseFloat(lat) : null;
  const parsedLng = lng.trim() ? parseFloat(lng) : null;
  const hasValidCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng);

  function handlePasteMaps(val: string) {
    setMapsPaste(val);
    const coords = parseGoogleMapsCoords(val);
    if (coords) {
      setLat(coords.lat.toFixed(6));
      setLng(coords.lng.toFixed(6));
      toast.success(`Đã tách tọa độ GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (
      (parsedLat !== null && (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
      (parsedLng !== null && (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
    ) {
      toast.error('Tọa độ vĩ độ / kinh độ không hợp lệ');
      return;
    }

    try {
      await updateLineage.mutateAsync({
        id: lineage.id,
        payload: {
          settings: {
            ...(lineage.settings ?? {}),
            ancestral_hall: {
              name: name.trim() || `Nhà thờ ${lineage.name}`,
              address: address.trim(),
              latitude: parsedLat,
              longitude: parsedLng,
              note: note.trim() || undefined,
            },
          },
        },
      });
      toast.success('Đã lưu thông tin Nhà thờ họ / Từ đường');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu thông tin Từ đường');
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="h-4.5 w-4.5 text-red-700" />
              Nhà thờ họ / Từ đường (GPS)
            </CardTitle>
            <CardDescription className="mt-1">
              Lưu tọa độ Nhà thờ họ để hiển thị trên Bản đồ dòng họ và chỉ đường Google Maps.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" asChild>
            <Link href={`/map?lineage_id=${lineage.id}`}>
              <MapPin className="h-3.5 w-3.5" />
              Mở bản đồ
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="hall-name" className="text-xs">
                Tên Nhà thờ họ / Từ đường
              </Label>
              <Input
                id="hall-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Từ đường Đại Tôn họ Nguyễn"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hall-address" className="text-xs">
                Địa chỉ
              </Label>
              <Input
                id="hall-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Thôn, xã, huyện, tỉnh..."
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="hall-maps-paste"
              className="flex items-center gap-1 text-xs text-muted-foreground"
            >
              <Compass className="h-3.5 w-3.5 text-primary" />
              Dán link Google Maps (tự động tách tọa độ)
            </Label>
            <Input
              id="hall-maps-paste"
              value={mapsPaste}
              onChange={(e) => handlePasteMaps(e.target.value)}
              placeholder="VD: https://www.google.com/maps/@20.512345,106.456789,17z hoặc 20.5123, 106.4567"
              className="text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="hall-lat" className="text-xs">
                Vĩ độ (Latitude)
              </Label>
              <Input
                id="hall-lat"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="20.512345"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hall-lng" className="text-xs">
                Kinh độ (Longitude)
              </Label>
              <Input
                id="hall-lng"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="106.456789"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="hall-note" className="text-xs">
              Ghi chú đường đi / Liên hệ trông coi (tùy chọn)
            </Label>
            <Textarea
              id="hall-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Từ ngã ba đình làng rẽ phải 200m..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {hasValidCoords ? (
              <a
                href={googleMapsDirectionsUrl(parsedLat, parsedLng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Kiểm tra trên Google Maps
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">Chưa có tọa độ GPS</span>
            )}
            <Button type="submit" size="sm" disabled={updateLineage.isPending}>
              {updateLineage.isPending ? 'Đang lưu...' : 'Lưu vị trí Từ đường'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
