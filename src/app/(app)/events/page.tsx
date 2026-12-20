'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Image as ImageIcon,
  List,
  MapPin,
  Plus,
  Repeat,
  Save,
  Sparkles,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { EventList } from '@/components/events/event-list';
import { GioInvitationDialog } from '@/components/events/gio-invitation-dialog';
import { LunarCalendar } from '@/components/calendar/lunar-calendar';
import { useLineages, useUpdateLineage } from '@/hooks/use-lineages';
import { useEvents } from '@/hooks/use-events';
import {
  downloadAnniversariesIcs,
  useLineageAnniversaries,
} from '@/hooks/use-anniversaries';
import type { ResolvedAnniversary } from '@/lib/lunar/anniversary-resolver';

function CountdownBadge({ entry }: { entry: ResolvedAnniversary }) {
  if (entry.is_today) {
    return (
      <Badge className="bg-red-600 text-white hover:bg-red-700 text-[11px] font-semibold">
        Hôm nay · Chính Kỵ
      </Badge>
    );
  }
  if (entry.is_tomorrow) {
    return (
      <Badge className="bg-amber-600 text-white hover:bg-amber-700 text-[11px] font-semibold">
        Ngày mai (Tiên Thường hôm nay)
      </Badge>
    );
  }
  if (entry.is_within_7_days) {
    return (
      <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-medium dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800">
        Còn {entry.days_until} ngày
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground">
      Còn {entry.days_until} ngày
    </Badge>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function EventsPageContent() {
  const searchParams = useSearchParams();
  const queryLineageId = Number(searchParams.get('lineage_id') ?? '0');

  const { data: lineages, isLoading: lineagesLoading } = useLineages();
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

  const { data: eventsData } = useEvents(selectedLineageId, { per_page: 200 });
  const {
    data: annivData,
    isLoading: annivLoading,
    refetch: refetchAnniv,
  } = useLineageAnniversaries(selectedLineageId);
  const updateLineage = useUpdateLineage();

  const [inviteCard, setInviteCard] = useState<{
    title: string;
    lunarDate: string;
    solarDate: string;
    location: string;
    host?: string;
  } | null>(null);

  const configuredStartYear =
    typeof selectedLineage?.settings?.cau_duong_start_year === 'number'
      ? selectedLineage.settings.cau_duong_start_year
      : annivData?.cau_duong?.start_year ?? new Date().getFullYear();

  const [cauDuongDraft, setCauDuongDraft] = useState<{
    lineageId: number;
    value: string;
  } | null>(null);

  const cauDuongStartYearInput =
    cauDuongDraft?.lineageId === selectedLineageId
      ? cauDuongDraft.value
      : String(configuredStartYear);

  const anniversaries = annivData?.anniversaries ?? [];
  const cauDuong = annivData?.cau_duong ?? null;
  const soonCount = anniversaries.filter((a) => a.days_until <= 30).length;
  const currentHostLabel = cauDuong?.schedule?.[0]?.host?.label ?? '';

  function openInviteForAnniversary(entry: ResolvedAnniversary) {
    setInviteCard({
      title: `Lễ Kỵ Nhật — Cụ ${entry.full_name}`,
      lunarDate: `${entry.lunar_label} (${entry.upcoming_lunar_can_chi})`,
      solarDate: `${entry.next_weekday}, ${entry.next_solar_display}`,
      location:
        selectedLineage?.settings?.ancestral_hall?.address ||
        selectedLineage?.origin_location ||
        `Tại Nhà thờ ${selectedLineage?.name || 'Gia tộc'}`,
      host: currentHostLabel,
    });
  }

  function handleDownloadIcs() {
    if (!selectedLineage || anniversaries.length === 0) return;
    downloadAnniversariesIcs(
      selectedLineage.name,
      anniversaries,
      3,
      selectedLineage.slug || selectedLineage.id,
    );
    toast.success('Đã tải file lịch giỗ 3 năm (.ics) kèm nhắc trước 7 ngày & 1 ngày Tiên Thường');
  }

  async function handleSaveCauDuongStartYear(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLineage) return;
    const parsedYear = parseInt(cauDuongStartYearInput, 10);
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2200) {
      toast.error('Vui lòng nhập năm bắt đầu hợp lệ (1900–2200)');
      return;
    }
    try {
      await updateLineage.mutateAsync({
        id: selectedLineage.id,
        payload: {
          settings: {
            ...(selectedLineage.settings ?? {}),
            cau_duong_start_year: parsedYear,
          },
        },
      });
      await refetchAnniv();
      setCauDuongDraft(null);
      toast.success(`Đã lưu năm mốc luân phiên Cầu Đương: ${parsedYear}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt Cầu Đương');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sự kiện &amp; Lịch Giỗ Thông Minh</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Tự động quy đổi ngày giỗ Âm → Dương lịch, lịch Cầu Đương 5 năm, xuất lịch .ics và tạo thiệp mời Zalo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lineagesLoading ? (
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

          {selectedLineageId > 0 && anniversaries.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={handleDownloadIcs}
            >
              <CalendarPlus className="h-3.5 w-3.5 text-amber-700" />
              Tải lịch giỗ (.ics)
            </Button>
          )}

          {selectedLineageId > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() =>
                setInviteCard({
                  title: `Lễ Giỗ & Họp Mặt ${selectedLineage?.name || 'Dòng Họ'}`,
                  lunarDate: '',
                  solarDate: '',
                  location:
                    selectedLineage?.settings?.ancestral_hall?.address ||
                    selectedLineage?.origin_location ||
                    `Tại Nhà thờ ${selectedLineage?.name || ''}`,
                  host: currentHostLabel,
                })
              }
            >
              <ImageIcon className="h-3.5 w-3.5 text-primary" />
              Tạo Thiệp Mời Giỗ
            </Button>
          )}

          {selectedLineageId > 0 && (
            <Button asChild size="sm" className="gap-1">
              <Link href={`/events/new?lineage_id=${selectedLineageId}`}>
                <Plus className="h-3.5 w-3.5" />
                Thêm sự kiện
              </Link>
            </Button>
          )}
        </div>
      </div>

      {selectedLineageId > 0 ? (
        <Tabs defaultValue="anniversaries" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="anniversaries" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Lịch Giỗ Thông Minh
              {anniversaries.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">
                  {anniversaries.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="cau-duong" className="gap-1.5">
              <Repeat className="h-3.5 w-3.5" />
              Lịch Cầu Đương 5 năm
            </TabsTrigger>
            <TabsTrigger value="events" className="gap-1.5">
              <List className="h-3.5 w-3.5" />
              Sự kiện dòng họ
              {(eventsData?.data?.length ?? 0) > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">
                  {eventsData?.data?.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="calendar" className="gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Lịch Âm
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Smart Lunar Anniversaries */}
          <TabsContent value="anniversaries" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CalendarDays className="h-4 w-4 text-amber-700" />
                      Lịch Giỗ Sắp Tới (Quy đổi Âm → Dương lịch tự động)
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Tính toán ngoại tuyến (GMT+7) ngày Chính Kỵ &amp; Tiên Thường (T-1) từ hồ sơ người đã khuất.
                    </CardDescription>
                  </div>
                  {anniversaries.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="shrink-0 bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                    >
                      {anniversaries.length} ngày giỗ
                      {soonCount > 0 ? ` · ${soonCount} trong 30 ngày tới` : ''}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {annivLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-24 w-full rounded-xl" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                  </div>
                ) : anniversaries.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center">
                    <Sparkles className="mx-auto h-8 w-8 text-amber-600/80" />
                    <p className="mt-2 text-sm font-medium">
                      Chưa có ngày giỗ nào từ hồ sơ gia phả
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">
                      Mở cây gia phả, chọn người đã khuất, đánh dấu &ldquo;Đã mất&rdquo; và nhập ngày mất (Âm hoặc Dương lịch) để hệ thống tự tính lịch giỗ hằng năm.
                    </p>
                    <Button asChild size="sm" variant="outline" className="mt-4">
                      <Link href={`/lineage/${selectedLineageId}`}>Mở cây gia phả</Link>
                    </Button>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {anniversaries.map((entry) => (
                      <li
                        key={entry.person_id}
                        className={`rounded-xl border p-4 transition-colors ${
                          entry.is_within_7_days
                            ? 'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20'
                            : 'border-border bg-card hover:bg-muted/30'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="h-10 w-10 shrink-0 border">
                            {entry.avatar ? (
                              <AvatarImage src={entry.avatar} alt={entry.full_name} />
                            ) : null}
                            <AvatarFallback className="text-xs bg-muted">
                              {getInitials(entry.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/person/${entry.person_id}`}
                                  className="text-sm font-semibold hover:text-primary hover:underline"
                                >
                                  {entry.full_name}
                                </Link>
                                {entry.generation_number ? (
                                  <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                                    Đời {entry.generation_number}
                                  </Badge>
                                ) : null}
                                {entry.ten_huy ? (
                                  <span className="text-xs text-muted-foreground">
                                    (Húy: {entry.ten_huy})
                                  </span>
                                ) : null}
                              </div>
                              <CountdownBadge entry={entry} />
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                              <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                                <CalendarDays className="h-3.5 w-3.5" />
                                Giỗ: {entry.lunar_label}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                Chính Kỵ:{' '}
                                <strong>
                                  {entry.next_weekday}, {entry.next_solar_display}
                                </strong>
                                {entry.upcoming_lunar_can_chi && (
                                  <span className="text-muted-foreground">
                                    ({entry.upcoming_lunar_can_chi})
                                  </span>
                                )}
                              </span>
                              {entry.tien_thuong_solar_display && (
                                <span className="text-muted-foreground">
                                  Tiên Thường: <strong>{entry.tien_thuong_solar_display}</strong>
                                </span>
                              )}
                            </div>

                            {entry.burial_place && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                <MapPin className="h-3 w-3 shrink-0" />
                                An táng: {entry.burial_place}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1 px-2.5 text-xs"
                                onClick={() => openInviteForAnniversary(entry)}
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                Tạo Thiệp Mời Giỗ
                              </Button>
                              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                                <Link href={`/person/${entry.person_id}`}>
                                  <User className="h-3 w-3 mr-1" />
                                  Xem hồ sơ
                                </Link>
                              </Button>
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {anniversaries.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    <span>
                      File <code>.ics</code> tính sẵn ngày Dương lịch cho{' '}
                      <strong className="text-foreground">3 năm liên tiếp</strong> và đặt nhắc trước 7 ngày &amp; 1 ngày (Lễ Tiên Thường).
                    </span>
                    <Button
                      size="sm"
                      variant="link"
                      className="h-auto p-0 text-xs font-medium"
                      onClick={handleDownloadIcs}
                    >
                      <CalendarPlus className="h-3.5 w-3.5 mr-1" />
                      Tải file .ics cho Google / Apple Calendar
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 2: Cầu Đương 5-year Rotating Host Schedule */}
          <TabsContent value="cau-duong" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Repeat className="h-4 w-4 text-amber-700" />
                      Lịch Cầu Đương / Đăng Cai Luân Phiên 5 năm
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Phân công luân phiên minh bạch giữa{' '}
                      {cauDuong
                        ? `${cauDuong.units.length} ${
                            cauDuong.unit_source === 'branches'
                              ? 'chi / nhánh dòng họ'
                              : 'hộ gia đình đại diện'
                          }`
                        : 'các chi nhánh hoặc hộ gia đình đại diện'}{' '}
                      kèm đơn vị kế tiếp (dự phòng).
                    </CardDescription>
                  </div>

                  <form
                    onSubmit={handleSaveCauDuongStartYear}
                    className="flex items-end gap-2"
                  >
                    <div className="space-y-1">
                      <Label htmlFor="cau-duong-start" className="text-xs text-muted-foreground">
                        Năm mốc bắt đầu
                      </Label>
                      <Input
                        id="cau-duong-start"
                        type="number"
                        min={1900}
                        max={2200}
                        value={cauDuongStartYearInput}
                        onChange={(e) =>
                          setCauDuongDraft({
                            lineageId: selectedLineageId,
                            value: e.target.value,
                          })
                        }
                        className="h-8 w-24 text-xs"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 text-xs"
                      disabled={updateLineage.isPending}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {updateLineage.isPending ? 'Đang lưu...' : 'Lưu mốc'}
                    </Button>
                  </form>
                </div>
              </CardHeader>
              <CardContent>
                {annivLoading ? (
                  <Skeleton className="h-48 w-full rounded-xl" />
                ) : !cauDuong || cauDuong.schedule.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    Chưa đủ dữ liệu chi nhánh hoặc thành viên để lập lịch Cầu Đương. Hãy thêm chi nhánh trong Cài đặt dòng họ hoặc thêm thành viên trên cây gia phả.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-muted/60 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Năm</th>
                            <th className="px-4 py-2.5 font-medium">Đơn vị đăng cai chính (Cầu Đương)</th>
                            <th className="px-4 py-2.5 font-medium">Đơn vị kế tiếp (Dự phòng)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {cauDuong.schedule.map((row, idx) => (
                            <tr
                              key={row.year}
                              className={idx === 0 ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}
                            >
                              <td className="px-4 py-3 align-top">
                                <Badge variant={idx === 0 ? 'default' : 'outline'}>
                                  Năm {row.year}
                                </Badge>
                                {idx === 0 && (
                                  <p className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                    Đương nhiệm
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3 align-top">
                                <p className="font-semibold text-foreground">{row.host.label}</p>
                                <p className="text-xs text-muted-foreground">{row.host.subtitle}</p>
                              </td>
                              <td className="px-4 py-3 align-top text-muted-foreground">
                                {row.backup ? (
                                  <>
                                    <p className="font-medium text-foreground/90">
                                      {row.backup.label}
                                    </p>
                                    <p className="text-xs">{row.backup.subtitle}</p>
                                  </>
                                ) : (
                                  <span className="text-xs italic">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        Thứ tự vòng xoay ({cauDuong.units.length} đơn vị):
                      </span>{' '}
                      {cauDuong.units.map((u) => `${u.order}. ${u.label}`).join(' → ')}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 3: Custom Clan Events CRUD */}
          <TabsContent value="events">
            <EventList lineageId={selectedLineageId} />
          </TabsContent>

          {/* Tab 4: Lunar Calendar Grid */}
          <TabsContent value="calendar">
            <LunarCalendar
              lineageId={selectedLineageId}
              events={eventsData?.data ?? []}
              anniversaries={anniversaries}
              onCreateInvite={openInviteForAnniversary}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
          <p className="text-sm">
            {lineagesLoading
              ? 'Đang tải danh sách dòng họ...'
              : 'Chưa có dòng họ nào. Vui lòng tạo dòng họ trước để quản lý sự kiện và lịch giỗ.'}
          </p>
          {!lineagesLoading && (
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href="/lineage/new">Tạo dòng họ mới</Link>
            </Button>
          )}
        </div>
      )}

      {selectedLineageId > 0 && (
        <GioInvitationDialog
          open={!!inviteCard}
          onOpenChange={(open) => !open && setInviteCard(null)}
          lineageName={selectedLineage?.name || 'Gia Phả Dòng Họ'}
          defaultTitle={inviteCard?.title}
          defaultLunarDate={inviteCard?.lunarDate}
          defaultSolarDate={inviteCard?.solarDate}
          defaultLocation={inviteCard?.location}
          defaultHost={inviteCard?.host}
        />
      )}
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <EventsPageContent />
    </Suspense>
  );
}
