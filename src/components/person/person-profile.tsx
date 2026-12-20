'use client';

import Link from 'next/link';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { Person } from '@/types/person';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatFlexibleDate } from '@/lib/utils/flexible-date-utils';
import { googleMapsDirectionsUrl } from '@/components/person/coords-parser';

const GENDER_LABELS: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
  unknown: 'Không rõ',
};

interface PersonProfileProps {
  person: Person;
}

export function PersonProfile({ person }: PersonProfileProps) {
  const initials = [person.ho, person.ten]
    .filter(Boolean)
    .map((s) => s![0])
    .join('');

  const hasBurialCoords =
    person.burial_latitude != null && person.burial_longitude != null;
  const hasBurialInfo = !person.is_alive && (Boolean(person.burial_place) || hasBurialCoords);

  return (
    <Card>
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-col items-start gap-6 sm:flex-row">
          <Avatar className="h-24 w-24 shrink-0">
            {person.avatar && (
              <AvatarImage src={person.avatar} alt={person.full_name} className="object-cover" />
            )}
            <AvatarFallback className="bg-muted text-2xl font-bold">
              {initials || '?'}
            </AvatarFallback>
          </Avatar>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold">{person.full_name}</h2>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{GENDER_LABELS[person.gender] || person.gender}</Badge>
              {person.generation_number && (
                <Badge variant="outline">Thế hệ {person.generation_number}</Badge>
              )}
              {!person.is_alive && <Badge variant="secondary">Đã mất</Badge>}
            </div>

            <div className="space-y-1 text-sm text-muted-foreground">
              {person.birth_date && <p>Sinh: {formatFlexibleDate(person.birth_date)}</p>}
              {person.birth_place && <p>Nơi sinh: {person.birth_place}</p>}
              {!person.is_alive && person.death_date && (
                <p>Mất: {formatFlexibleDate(person.death_date)}</p>
              )}
              {!person.is_alive && person.death_place && <p>Nơi mất: {person.death_place}</p>}
            </div>
          </div>
        </div>

        {hasBurialInfo && (
          <>
            <Separator />
            <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:bg-emerald-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900 dark:text-emerald-300">
                  <MapPin className="h-4 w-4 text-emerald-700" />
                  Vị trí mộ phần &amp; An táng
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" asChild>
                    <Link href={`/map?lineage_id=${person.lineage_id}`}>
                      <MapPin className="h-3 w-3" />
                      Bản đồ dòng họ
                    </Link>
                  </Button>
                  {hasBurialCoords && (
                    <Button size="sm" className="h-7 gap-1 text-xs" asChild>
                      <a
                        href={googleMapsDirectionsUrl(
                          Number(person.burial_latitude),
                          Number(person.burial_longitude),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Navigation className="h-3 w-3" />
                        Chỉ đường Google Maps
                        <ExternalLink className="h-3 w-3 opacity-75" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
              {person.burial_place && (
                <p className="text-sm text-foreground/90">{person.burial_place}</p>
              )}
              {hasBurialCoords && (
                <p className="font-mono text-xs text-muted-foreground">
                  GPS: {Number(person.burial_latitude).toFixed(6)},{' '}
                  {Number(person.burial_longitude).toFixed(6)}
                </p>
              )}
            </div>
          </>
        )}

        {(person.ten_thuong_goi ||
          person.ten_huy ||
          person.ten_thuy ||
          person.ten_hieu ||
          person.han_nom_name) && (
          <>
            <Separator />
            <div>
              <h3 className="mb-2 text-sm font-semibold">Tên gọi khác</h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {person.ten_thuong_goi && (
                  <>
                    <dt className="text-muted-foreground">Tên thường gọi</dt>
                    <dd>{person.ten_thuong_goi}</dd>
                  </>
                )}
                {person.ten_huy && (
                  <>
                    <dt className="text-muted-foreground">Tên huý</dt>
                    <dd>{person.ten_huy}</dd>
                  </>
                )}
                {person.ten_thuy && (
                  <>
                    <dt className="text-muted-foreground">Tên thuỵ</dt>
                    <dd>{person.ten_thuy}</dd>
                  </>
                )}
                {person.ten_hieu && (
                  <>
                    <dt className="text-muted-foreground">Hiệu</dt>
                    <dd>{person.ten_hieu}</dd>
                  </>
                )}
                {person.han_nom_name && (
                  <>
                    <dt className="text-muted-foreground">Tên Hán Nôm</dt>
                    <dd>{person.han_nom_name}</dd>
                  </>
                )}
              </dl>
            </div>
          </>
        )}

        {person.biography && (
          <>
            <Separator />
            <div>
              <h3 className="mb-2 text-sm font-semibold">Tiểu sử</h3>
              <p className="whitespace-pre-wrap text-sm">{person.biography}</p>
            </div>
          </>
        )}

        <Separator />
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold">{person.parents_count ?? 0}</p>
            <p className="text-xs text-muted-foreground">Cha mẹ</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{person.spouses_count ?? 0}</p>
            <p className="text-xs text-muted-foreground">Vợ/chồng</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{person.children_count ?? 0}</p>
            <p className="text-xs text-muted-foreground">Con cái</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
