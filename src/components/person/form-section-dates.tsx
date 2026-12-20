'use client';

import { useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { Compass, ExternalLink, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FlexibleDatePicker } from '@/components/person/flexible-date-picker';
import {
  googleMapsDirectionsUrl,
  parseGoogleMapsCoords,
} from '@/components/person/coords-parser';
import { PersonFormValues } from '@/lib/validations/person-schema';

export interface BurialLocationState {
  burial_place: string;
  burial_latitude: string;
  burial_longitude: string;
}

interface DatesSectionProps {
  form: UseFormReturn<PersonFormValues>;
  burial?: BurialLocationState;
  onBurialChange?: (patch: Partial<BurialLocationState>) => void;
}

export function DatesSection({ form, burial, onBurialChange }: DatesSectionProps) {
  const { register, control, watch, setValue } = form;
  const isDeceased = watch('is_deceased');
  const [mapsLink, setMapsLink] = useState('');

  const parsedLat = burial?.burial_latitude ? parseFloat(burial.burial_latitude) : NaN;
  const parsedLng = burial?.burial_longitude ? parseFloat(burial.burial_longitude) : NaN;
  const hasValidCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

  function handlePasteMapsLink(val: string) {
    setMapsLink(val);
    if (!onBurialChange) return;
    const coords = parseGoogleMapsCoords(val);
    if (coords) {
      onBurialChange({
        burial_latitude: coords.lat.toFixed(6),
        burial_longitude: coords.lng.toFixed(6),
      });
      toast.success(
        `Đã tự động tách tọa độ GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
      );
    }
  }

  return (
    <AccordionItem value="dates">
      <AccordionTrigger className="text-base font-semibold">
        Ngày tháng &amp; Nơi an táng
      </AccordionTrigger>
      <AccordionContent className="space-y-5 pt-2">
        <div className="flex items-center gap-2">
          <Checkbox
            id="is_deceased"
            checked={isDeceased}
            onCheckedChange={(checked) => setValue('is_deceased', Boolean(checked))}
          />
          <Label htmlFor="is_deceased" className="cursor-pointer">
            Đã mất
          </Label>
        </div>

        <FlexibleDatePicker label="Ngày sinh" fieldName="birth_date" control={control} />

        <div className="space-y-1">
          <Label htmlFor="birth_place">Nơi sinh</Label>
          <Input
            id="birth_place"
            {...register('birth_place')}
            placeholder="Tỉnh/thành phố, quốc gia"
          />
        </div>

        {isDeceased && (
          <>
            <FlexibleDatePicker label="Ngày mất" fieldName="death_date" control={control} />
            <div className="space-y-1">
              <Label htmlFor="death_place">Nơi mất</Label>
              <Input
                id="death_place"
                {...register('death_place')}
                placeholder="Tỉnh/thành phố, quốc gia"
              />
            </div>

            {burial && onBurialChange && (
              <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/35 p-4 dark:bg-emerald-950/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900 dark:text-emerald-300">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    Vị trí mộ phần (Bản đồ GPS)
                  </div>
                  {hasValidCoords && (
                    <a
                      href={googleMapsDirectionsUrl(parsedLat, parsedLng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                    >
                      Xem Google Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="burial_place" className="text-xs">
                    Nơi an táng / Nghĩa trang
                  </Label>
                  <Input
                    id="burial_place"
                    value={burial.burial_place}
                    onChange={(e) => onBurialChange({ burial_place: e.target.value })}
                    placeholder="VD: Nghĩa trang Thụy Phong, Thái Thụy, Thái Bình"
                    className="bg-background text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="burial_maps_paste"
                    className="flex items-center gap-1 text-xs text-muted-foreground"
                  >
                    <Compass className="h-3.5 w-3.5 text-emerald-700" />
                    Dán link Google Maps (tự động tách tọa độ)
                  </Label>
                  <Input
                    id="burial_maps_paste"
                    value={mapsLink}
                    onChange={(e) => handlePasteMapsLink(e.target.value)}
                    placeholder="VD: https://www.google.com/maps/@20.512345,106.456789,17z hoặc 20.5123, 106.4567"
                    className="bg-background text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="burial_latitude" className="text-xs">
                      Vĩ độ (Latitude)
                    </Label>
                    <Input
                      id="burial_latitude"
                      value={burial.burial_latitude}
                      onChange={(e) => onBurialChange({ burial_latitude: e.target.value })}
                      placeholder="20.512345"
                      className="bg-background font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="burial_longitude" className="text-xs">
                      Kinh độ (Longitude)
                    </Label>
                    <Input
                      id="burial_longitude"
                      value={burial.burial_longitude}
                      onChange={(e) => onBurialChange({ burial_longitude: e.target.value })}
                      placeholder="106.456789"
                      className="bg-background font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
