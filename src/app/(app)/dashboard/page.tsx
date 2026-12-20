'use client';

import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart2,
  BookMarked,
  BookOpen,
  CalendarDays,
  Contact,
  Database,
  Flame,
  GitMerge,
  Image as ImageIcon,
  MapPin,
  Plus,
  TreePine,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import { useLineages } from '@/hooks/use-lineages';
import { UpcomingEventsWidget } from '@/components/events/upcoming-events-widget';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnniversaryItem } from '@/types/genealogy';
import type { ApiResponse } from '@/types/api';
import type { GenealogyEventSummary } from '@/types/event';

interface ToolCardItem {
  href: string;
  icon: LucideIcon;
  title: string;
  desc: string;
}

const FAMILY_TOOLS: ToolCardItem[] = [
  {
    href: '/lineage',
    icon: TreePine,
    title: 'Cây gia phả',
    desc: '8 chế độ xem (Quạt, Phả đồ, Sơ đồ tư duy…) & xuất tranh in A4–A0',
  },
  {
    href: '/events',
    icon: CalendarDays,
    title: 'Lịch Giỗ & Sự kiện',
    desc: 'Lịch giỗ Âm lịch thông minh · Cầu Đương 5 năm · Thiệp Giỗ · .ics',
  },
  {
    href: '/book',
    icon: BookMarked,
    title: 'Sách Gia Phả',
    desc: 'Biên soạn sách in A4/A5 3 giao diện bìa, mục lục & phụ lục ngày giỗ',
  },
  {
    href: '/portal',
    icon: Wallet,
    title: 'Quỹ họ & Bảng tin',
    desc: 'Sổ thu chi công đức, bảng vàng đóng góp & thông báo họp họ',
  },
  {
    href: '/gallery',
    icon: ImageIcon,
    title: 'Thư viện Ảnh & Âm thanh',
    desc: 'Lưu giữ ảnh gia tộc & ghi âm ký ức lời kể ông bà ngay trên trình duyệt',
  },
  {
    href: '/map',
    icon: MapPin,
    title: 'Bản đồ Mộ phần',
    desc: 'Ghim GPS Từ đường, mộ phần tổ tiên & chỉ đường Google Maps',
  },
  {
    href: '/kinship',
    icon: GitMerge,
    title: 'Tra danh xưng',
    desc: 'Tính quan hệ huyết thống & cách xưng hô theo vùng miền Bắc · Trung · Nam',
  },
  {
    href: '/stats',
    icon: BarChart2,
    title: 'Thống kê dòng họ',
    desc: 'Phân bổ thế hệ, giới tính, tuổi thọ trung bình & 12 Con Giáp',
  },
  {
    href: '/directory',
    icon: Contact,
    title: 'Danh bạ thành viên',
    desc: 'Tra cứu nhanh thông tin liên hệ, tìm theo đời & trạng thái',
  },
  {
    href: '/data',
    icon: Database,
    title: 'Xuất / Nhập dữ liệu',
    desc: 'Excel CSV tiếng Việt, GEDCOM 5.5.1 & sao lưu/khôi phục JSON',
  },
];

interface LineageAnniversariesPayload {
  lineage_id: number;
  lineage_name: string;
  anniversaries: AnniversaryItem[];
}

function StatCard({
  title,
  icon,
  value,
  subtitle,
}: {
  title: string;
  icon: React.ReactNode;
  value: number | null;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {value === null ? (
          <Skeleton className="h-7 w-16" />
        ) : (
          <p className="text-2xl font-bold">{value.toLocaleString('vi-VN')}</p>
        )}
        {subtitle && (
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: lineages, isLoading: lineagesLoading } = useLineages();

  const lineageList = lineages ?? [];

  // Aggregate event counts across ALL lineages (not just the first lineage)
  const eventCountQueries = useQueries({
    queries: lineageList.map((lineage) => ({
      queryKey: ['dashboard-events-count', lineage.id],
      queryFn: async () => {
        const res = await fetch(
          `/api/proxy/lineages/${lineage.id}/events?per_page=1`,
        );
        if (!res.ok) return 0;
        const json = (await res.json()) as ApiResponse<GenealogyEventSummary[]>;
        return json.meta?.total_entries ?? json.data?.length ?? 0;
      },
      staleTime: 60_000,
    })),
  });

  // Aggregate smart lunar anniversaries across ALL lineages
  const anniversaryQueries = useQueries({
    queries: lineageList.map((lineage) => ({
      queryKey: ['dashboard-anniversaries', lineage.id],
      queryFn: async (): Promise<LineageAnniversariesPayload | null> => {
        const res = await fetch(`/api/proxy/lineages/${lineage.id}/anniversaries`);
        if (!res.ok) return null;
        const json = (await res.json()) as ApiResponse<LineageAnniversariesPayload>;
        return json.data ?? null;
      },
      staleTime: 60_000,
    })),
  });

  const lineagesCount = lineagesLoading ? null : lineageList.length;
  const totalPersonsCount = lineagesLoading
    ? null
    : lineageList.reduce((sum, l) => sum + (l.persons_count ?? 0), 0);

  const eventsLoading =
    lineagesLoading || eventCountQueries.some((q) => q.isLoading);
  const totalEventsCount = eventsLoading
    ? null
    : eventCountQueries.reduce((sum, q) => sum + (q.data ?? 0), 0);

  const anniversariesLoading =
    lineagesLoading || anniversaryQueries.some((q) => q.isLoading);

  const allUpcomingAnniversaries = anniversaryQueries
    .flatMap((q) => {
      const payload = q.data;
      if (!payload) return [];
      return payload.anniversaries.map((item) => ({
        ...item,
        lineage_id: payload.lineage_id,
        lineage_name: payload.lineage_name,
      }));
    })
    .sort((a, b) => a.days_until - b.days_until);

  const anniversariesWithin30Days = anniversariesLoading
    ? null
    : allUpcomingAnniversaries.filter((a) => a.days_until <= 30).length;

  const nextAnniversaries = allUpcomingAnniversaries.slice(0, 5);
  const primaryLineage = lineageList[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Xin chào, {user?.name?.trim() || 'bạn'}!
          </h1>
          <p className="text-muted-foreground">
            Tổng quan toàn bộ dòng họ, lịch giỗ Âm lịch và công cụ quản trị Gia Phả 365
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {primaryLineage && (
            <Button variant="outline" asChild>
              <Link href={`/lineage/${primaryLineage.id}`}>
                <TreePine className="mr-2 h-4 w-4" />
                Mở cây gia phả
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/lineage/new">
              <Plus className="mr-2 h-4 w-4" />
              Tạo gia phả mới
            </Link>
          </Button>
        </div>
      </div>

      {/* Cross-lineage stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Số dòng họ"
          icon={<BookOpen className="h-4 w-4 text-muted-foreground" />}
          value={lineagesCount}
          subtitle="Không giới hạn số dòng họ"
        />
        <StatCard
          title="Tổng thành viên"
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          value={totalPersonsCount}
          subtitle="Tổng hợp trên tất cả dòng họ"
        />
        <StatCard
          title="Ngày giỗ trong 30 ngày"
          icon={<Flame className="h-4 w-4 text-amber-500" />}
          value={anniversariesWithin30Days}
          subtitle="Tự động quy đổi Âm → Dương"
        />
        <StatCard
          title="Sự kiện dòng họ"
          icon={<CalendarDays className="h-4 w-4 text-muted-foreground" />}
          value={totalEventsCount}
          subtitle="Tổng sự kiện đã ghi nhận"
        />
      </div>

      {/* Upcoming Anniversaries + Upcoming Events */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-amber-500" />
                Ngày giỗ sắp tới
              </CardTitle>
              <CardDescription>
                Tự động tính từ ngày mất Âm lịch của các thành viên
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/events">
                Xem lịch giỗ
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {anniversariesLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : nextAnniversaries.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Chưa có ngày giỗ nào được tính toán. Hãy cập nhật ngày mất Âm lịch cho tổ tiên để hệ thống tự động nhắc lịch giỗ.
              </p>
            ) : (
              <div className="divide-y">
                {nextAnniversaries.map((item) => (
                  <div
                    key={`${item.lineage_id}-${item.person_id}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/person/${item.person_id}`}
                        className="truncate text-sm font-medium hover:underline"
                      >
                        {item.full_name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{item.lunar_label}</span>
                        <span>•</span>
                        <span>
                          {item.next_weekday}, {item.next_solar_display}
                        </span>
                        {lineageList.length > 1 && (
                          <>
                            <span>•</span>
                            <span>{item.lineage_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <Badge
                      variant={
                        item.is_today
                          ? 'destructive'
                          : item.is_within_7_days
                            ? 'default'
                            : 'secondary'
                      }
                      className="shrink-0"
                    >
                      {item.is_today
                        ? 'Hôm nay'
                        : item.is_tomorrow
                          ? 'Ngày mai'
                          : `Còn ${item.days_until} ngày`}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <UpcomingEventsWidget />
      </div>

      {/* Công cụ Gia Phả Grid */}
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Công cụ Gia Phả</h2>
          <p className="text-sm text-muted-foreground">
            Trọn bộ công cụ quản lý, bảo tồn và in ấn gia phả — 100% miễn phí
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {FAMILY_TOOLS.map((tool) => (
            <Link key={tool.href} href={tool.href} className="group block">
              <Card className="h-full transition-colors hover:border-primary/50 hover:bg-accent/30">
                <CardHeader className="pb-2">
                  <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <tool.icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="flex items-center justify-between text-sm font-semibold">
                    <span>{tool.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {tool.desc}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
