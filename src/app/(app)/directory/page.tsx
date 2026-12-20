'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, MapPin, Phone, Search, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLineages } from '@/hooks/use-lineages';
import { useLineagePersonsAll } from '@/hooks/use-data-exchange';
import { getConGiapShort } from '@/lib/genealogy/con-giap';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function DirectoryPageContent() {
  const searchParams = useSearchParams();
  const queryLineageId = Number(searchParams.get('lineage_id') ?? '0');

  const { data: lineages, isLoading: linLoading } = useLineages();
  const [manualLineageId, setManualLineageId] = useState<number>(
    Number.isInteger(queryLineageId) && queryLineageId > 0 ? queryLineageId : 0,
  );

  const selectedLineageId = useMemo(() => {
    if (manualLineageId > 0) return manualLineageId;
    if (lineages && lineages.length > 0) return lineages[0].id;
    return 0;
  }, [manualLineageId, lineages]);

  const { data: persons = [], isLoading } = useLineagePersonsAll(selectedLineageId);

  const [query, setQuery] = useState('');
  const [generationFilter, setGenerationFilter] = useState<string>('all');
  const [livingFilter, setLivingFilter] = useState<'all' | 'alive' | 'deceased'>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [contactOnly, setContactOnly] = useState(false);

  const generations = useMemo(() => {
    const set = new Set<number>();
    for (const p of persons) {
      if (p.generation_number != null) set.add(p.generation_number);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [persons]);

  const filtered = useMemo(() => {
    let list = persons;
    const needle = query.trim().toLowerCase();

    if (needle) {
      list = list.filter((p) => {
        const hay = [
          p.full_name,
          p.ho,
          p.ten_dem,
          p.ten,
          p.ten_thuong_goi,
          p.phone,
          p.email,
          p.address,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(needle);
      });
    }

    if (generationFilter !== 'all') {
      list = list.filter((p) => String(p.generation_number) === generationFilter);
    }

    if (livingFilter === 'alive') {
      list = list.filter((p) => p.is_alive);
    } else if (livingFilter === 'deceased') {
      list = list.filter((p) => !p.is_alive);
    }

    if (genderFilter !== 'all') {
      list = list.filter((p) => p.gender === genderFilter);
    }

    if (contactOnly) {
      list = list.filter((p) => Boolean(p.phone?.trim() || p.email?.trim() || p.address?.trim()));
    }

    return [...list].sort((a, b) =>
      (a.full_name || a.ten).localeCompare(b.full_name || b.ten, 'vi'),
    );
  }, [persons, query, generationFilter, livingFilter, genderFilter, contactOnly]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Danh bạ thành viên</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Tra cứu nhanh thông tin liên lạc, địa chỉ và lọc theo đời, tình trạng hoặc giới tính.
          </p>
        </div>

        {linLoading ? (
          <Skeleton className="h-9 w-56" />
        ) : (
          <Select
            value={selectedLineageId > 0 ? String(selectedLineageId) : ''}
            onValueChange={(v) => setManualLineageId(parseInt(v, 10))}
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
      </div>

      {linLoading || (selectedLineageId > 0 && isLoading) ? (
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : selectedLineageId <= 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
          <p className="text-sm">Chưa có dòng họ nào. Tạo gia phả trước để xem danh bạ.</p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/lineage/new">Tạo dòng họ mới</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filters Toolbar */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative lg:col-span-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Tìm tên, SĐT, email, địa chỉ..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="lg:col-span-2">
              <Select value={generationFilter} onValueChange={setGenerationFilter}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Tất cả đời" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả đời</SelectItem>
                  {generations.map((g) => (
                    <SelectItem key={g} value={String(g)}>
                      Đời {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select
                value={livingFilter}
                onValueChange={(v) => setLivingFilter(v as 'all' | 'alive' | 'deceased')}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Tình trạng" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả tình trạng</SelectItem>
                  <SelectItem value="alive">Còn sống</SelectItem>
                  <SelectItem value="deceased">Đã mất</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select
                value={genderFilter}
                onValueChange={(v) => setGenderFilter(v as 'all' | 'male' | 'female')}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Giới tính" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả giới tính</SelectItem>
                  <SelectItem value="male">Nam</SelectItem>
                  <SelectItem value="female">Nữ</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Button
                type="button"
                variant={contactOnly ? 'default' : 'outline'}
                className="w-full text-xs"
                onClick={() => setContactOnly((v) => !v)}
              >
                Có liên lạc
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Hiển thị <strong className="text-foreground">{filtered.length}</strong> /{' '}
            {persons.length} thành viên
          </p>

          <ul className="divide-y rounded-xl border bg-card shadow-sm">
            {filtered.map((p) => {
              const birthYear = p.birth_date?.lunar_year ?? p.birth_date?.solar_year ?? null;
              const giap = getConGiapShort(birthYear);
              return (
                <li
                  key={p.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar className="h-10 w-10 shrink-0 border">
                      {p.avatar ? <AvatarImage src={p.avatar} alt={p.full_name} /> : null}
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        {p.full_name ? getInitials(p.full_name) : <User className="h-4 w-4" />}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <Link
                        href={`/person/${p.id}`}
                        className="truncate font-semibold text-sm hover:text-primary hover:underline block"
                      >
                        {p.full_name || p.ten}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {p.generation_number != null && (
                          <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                            Đời {p.generation_number}
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5">
                          {p.gender === 'male' ? 'Nam' : p.gender === 'female' ? 'Nữ' : 'Khác'}
                        </Badge>
                        {giap && (
                          <Badge variant="outline" className="text-[10px] h-5 px-1.5">
                            Tuổi {giap}
                          </Badge>
                        )}
                        {!p.is_alive && (
                          <Badge
                            variant="outline"
                            className="text-[10px] h-5 px-1.5 text-muted-foreground"
                          >
                            Đã mất
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 pl-13 text-xs text-muted-foreground sm:items-end sm:pl-0">
                    {p.phone && (
                      <a
                        href={`tel:${p.phone}`}
                        className="inline-flex items-center gap-1.5 hover:text-primary"
                      >
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>{p.phone}</span>
                      </a>
                    )}
                    {p.email && (
                      <a
                        href={`mailto:${p.email}`}
                        className="inline-flex items-center gap-1.5 hover:text-primary"
                      >
                        <Mail className="h-3 w-3 shrink-0" />
                        <span>{p.email}</span>
                      </a>
                    )}
                    {p.address && (
                      <span className="inline-flex max-w-xs items-center gap-1.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{p.address}</span>
                      </span>
                    )}
                    {!p.phone && !p.email && !p.address && (
                      <span className="italic opacity-75">Chưa có thông tin liên lạc</span>
                    )}
                    <Link
                      href={`/person/${p.id}`}
                      className="text-[11px] font-medium text-primary hover:underline mt-0.5"
                    >
                      Xem hồ sơ →
                    </Link>
                  </div>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-4 py-12 text-center text-sm text-muted-foreground">
                Không tìm thấy thành viên phù hợp với bộ lọc hiện tại.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function DirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <DirectoryPageContent />
    </Suspense>
  );
}
