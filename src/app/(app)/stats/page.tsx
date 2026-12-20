'use client';

import { Suspense, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  Crown,
  Heart,
  HeartOff,
  Hourglass,
  Layers,
  Mars,
  Moon,
  Phone,
  Skull,
  Star,
  Tag,
  Users,
  Venus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLineages } from '@/hooks/use-lineages';
import {
  useLineagePersonsAll,
  useLineageRelationshipsAll,
} from '@/hooks/use-data-exchange';
import { computeFamilyStats } from '@/lib/genealogy/stats';

function StatCard({
  label,
  value,
  subtext,
  total,
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  total?: number;
  icon: ReactNode;
}) {
  const numVal = typeof value === 'number' ? value : null;
  const pct =
    numVal !== null && total && total > 0 ? Math.round((numVal / total) * 100) : null;

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex items-start gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          {subtext ? (
            <p className="text-[11px] text-muted-foreground">{subtext}</p>
          ) : pct !== null ? (
            <p className="text-[11px] text-muted-foreground">{pct}% tổng số</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function BarRow({
  label,
  count,
  max,
  color,
}: {
  label: string;
  count: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.max((count / max) * 100, count > 0 ? 2 : 0) : 0;
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-28 shrink-0 truncate text-xs font-medium text-muted-foreground">
        {label}
      </span>
      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-right text-xs font-semibold tabular-nums">{count}</span>
    </div>
  );
}

function StatsPageContent() {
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

  const selectedLineage = useMemo(
    () => lineages?.find((l) => l.id === selectedLineageId) ?? null,
    [lineages, selectedLineageId],
  );

  const { data: persons = [], isLoading: pLoading } = useLineagePersonsAll(selectedLineageId);
  const { data: rels = [], isLoading: rLoading } = useLineageRelationshipsAll(selectedLineageId);

  const stats = useMemo(() => computeFamilyStats(persons, rels), [persons, rels]);

  const loading = linLoading || (selectedLineageId > 0 && (pLoading || rLoading));
  const generationCount = stats.generationBreakdown.length;
  const maxGenCount = Math.max(...stats.generationBreakdown.map((g) => g.count), 1);
  const maxGiapCount = Math.max(...stats.conGiapBreakdown.map((g) => g.count), 1);
  const maxWestCount = Math.max(...stats.westernZodiacBreakdown.map((g) => g.count), 1);
  const maxSurnameCount = Math.max(...stats.surnameBreakdown.map((g) => g.count), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Thống kê dòng họ</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Tổng quan nhân khẩu, thế hệ, tuổi thọ, 12 con giáp và phân bố theo họ.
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

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : selectedLineageId <= 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
          <p className="text-sm">Chưa có dòng họ nào. Tạo gia phả trước để xem thống kê.</p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/lineage/new">Tạo dòng họ mới</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{selectedLineage?.name}</strong> · {stats.total}{' '}
            thành viên · {generationCount} thế hệ
          </p>

          {/* Primary KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Tổng thành viên"
              value={stats.total}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Còn sống"
              value={stats.alive}
              total={stats.total}
              icon={<Heart className="h-5 w-5 text-emerald-600" />}
            />
            <StatCard
              label="Đã mất"
              value={stats.deceased}
              total={stats.total}
              icon={<Skull className="h-5 w-5 text-stone-600" />}
            />
            <StatCard
              label="Số thế hệ"
              value={generationCount}
              subtext={
                generationCount > 0
                  ? `Từ Đời ${stats.generationBreakdown[0].gen} đến Đời ${stats.generationBreakdown[generationCount - 1].gen}`
                  : 'Chưa gắn số đời'
              }
              icon={<Layers className="h-5 w-5 text-amber-600" />}
            />
            <StatCard
              label="Tuổi thọ TB (đã mất)"
              value={
                stats.longevity.averageDeceasedLifespan != null
                  ? `${stats.longevity.averageDeceasedLifespan} tuổi`
                  : '—'
              }
              subtext={
                stats.longevity.deceasedWithKnownLifespanCount > 0
                  ? `Từ ${stats.longevity.deceasedWithKnownLifespanCount} hồ sơ đủ năm sinh & mất`
                  : 'Cần năm sinh & năm mất'
              }
              icon={<Hourglass className="h-5 w-5 text-amber-700" />}
            />
            <StatCard
              label="Tuổi TB (còn sống)"
              value={
                stats.longevity.averageLivingAge != null
                  ? `${stats.longevity.averageLivingAge} tuổi`
                  : '—'
              }
              subtext={
                stats.longevity.livingWithKnownAgeCount > 0
                  ? `Từ ${stats.longevity.livingWithKnownAgeCount} người có năm sinh`
                  : 'Cần năm sinh'
              }
              icon={<Award className="h-5 w-5 text-blue-600" />}
            />
            <StatCard
              label="Đã kết hôn"
              value={stats.married}
              total={stats.total}
              icon={<Heart className="h-5 w-5 text-rose-500" />}
            />
            <StatCard
              label="Có SĐT liên lạc"
              value={stats.withPhone}
              total={stats.total}
              icon={<Phone className="h-5 w-5 text-primary" />}
            />
          </div>

          {/* Longevity Highlights */}
          {(stats.longevity.oldestLiving || stats.longevity.longestLived) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {stats.longevity.oldestLiving && (
                <Card className="border-emerald-200/70 dark:border-emerald-900/50">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Cao niên nhất (còn sống)</p>
                      <Link
                        href={`/person/${stats.longevity.oldestLiving.personId}`}
                        className="text-base font-semibold hover:text-primary hover:underline"
                      >
                        {stats.longevity.oldestLiving.fullName}
                      </Link>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                      {stats.longevity.oldestLiving.age} tuổi
                    </span>
                  </CardContent>
                </Card>
              )}
              {stats.longevity.longestLived && (
                <Card className="border-amber-200/70 dark:border-amber-900/50">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Hưởng thọ cao nhất (đã mất)</p>
                      <Link
                        href={`/person/${stats.longevity.longestLived.personId}`}
                        className="text-base font-semibold hover:text-primary hover:underline"
                      >
                        {stats.longevity.longestLived.fullName}
                      </Link>
                    </div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                      {stats.longevity.longestLived.age} tuổi
                    </span>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Gender Breakdown & Secondary Counts */}
          {stats.total > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" /> Tỉ lệ giới tính &amp; gia đình
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex h-3.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="bg-blue-500 transition-all"
                      style={{ width: `${(stats.male / stats.total) * 100}%` }}
                    />
                    <div
                      className="bg-pink-500 transition-all"
                      style={{ width: `${(stats.female / stats.total) * 100}%` }}
                    />
                    {stats.other > 0 && (
                      <div
                        className="bg-slate-400 transition-all"
                        style={{ width: `${(stats.other / stats.total) * 100}%` }}
                      />
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Mars className="h-3.5 w-3.5 text-blue-600" />
                      Nam: <strong className="text-foreground">{stats.male}</strong> (
                      {Math.round((stats.male / stats.total) * 100)}%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Venus className="h-3.5 w-3.5 text-pink-500" />
                      Nữ: <strong className="text-foreground">{stats.female}</strong> (
                      {Math.round((stats.female / stats.total) * 100)}%)
                    </span>
                    {stats.other > 0 && (
                      <span>
                        Khác / Chưa rõ: <strong className="text-foreground">{stats.other}</strong>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Crown className="h-3.5 w-3.5 text-amber-500" />
                      Con trưởng: <strong className="text-foreground">{stats.firstBorn}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HeartOff className="h-3.5 w-3.5" />
                      Chưa kết hôn: <strong className="text-foreground">{stats.unmarried}</strong>
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Generation Bar Chart */}
          {stats.generationBreakdown.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Crown className="h-4 w-4 text-amber-500" /> Phân bố theo thế hệ
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {stats.generationBreakdown.map(({ gen, count }) => (
                  <BarRow
                    key={gen}
                    label={`Đời thứ ${gen}`}
                    count={count}
                    max={maxGenCount}
                    color="bg-amber-500"
                  />
                ))}
              </CardContent>
            </Card>
          )}

          {/* 12 Con Giáp, Surnames, Western Zodiac */}
          <div className="grid gap-4 md:grid-cols-2">
            {stats.conGiapBreakdown.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Moon className="h-4 w-4 text-orange-500" /> Phân bố 12 Con Giáp
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {stats.conGiapBreakdown.map(({ name, count }) => (
                    <BarRow
                      key={name}
                      label={name}
                      count={count}
                      max={maxGiapCount}
                      color="bg-orange-400"
                    />
                  ))}
                </CardContent>
              </Card>
            )}

            {stats.surnameBreakdown.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Tag className="h-4 w-4 text-emerald-600" /> Phân bố theo Họ
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {stats.surnameBreakdown.slice(0, 12).map(({ surname, count }) => (
                    <BarRow
                      key={surname}
                      label={`Họ ${surname}`}
                      count={count}
                      max={maxSurnameCount}
                      color="bg-emerald-500"
                    />
                  ))}
                </CardContent>
              </Card>
            )}

            {stats.westernZodiacBreakdown.length > 0 && (
              <Card className="md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Star className="h-4 w-4 text-purple-500" /> Cung hoàng đạo (theo ngày sinh Dương lịch)
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2.5 sm:grid-cols-2">
                  {stats.westernZodiacBreakdown.map(({ name, count }) => (
                    <BarRow
                      key={name}
                      label={name}
                      count={count}
                      max={maxWestCount}
                      color="bg-purple-400"
                    />
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function StatsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <StatsPageContent />
    </Suspense>
  );
}
