'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import {
  ArrowRight,
  Database,
  ExternalLink,
  GitMerge,
  Heart,
  Monitor,
  Moon,
  Palette,
  Shield,
  Sun,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const KINSHIP_REGION_STORAGE_KEY = 'giapha_kinship_region';

type KinshipRegionOption = 'bac' | 'trung' | 'nam';

const REGION_OPTIONS: Array<{
  id: KinshipRegionOption;
  label: string;
  sample: string;
  desc: string;
}> = [
  {
    id: 'bac',
    label: 'Miền Bắc',
    sample: 'Bố / Mẹ · Bác · Chú · Cô · Cậu · Dì',
    desc: 'Chuẩn xưng hô phổ biến ở miền Bắc và đồng bằng sông Hồng',
  },
  {
    id: 'trung',
    label: 'Miền Trung',
    sample: 'Ba / Mạ · O · Dượng · Mự · Chú · Bác',
    desc: 'Xưng hô đặc trưng Huế, Nghệ Tĩnh, Quảng Bình, Quảng Nam',
  },
  {
    id: 'nam',
    label: 'Miền Nam',
    sample: 'Ba / Má · Chú · Cô · Cậu · Dì · Anh Hai / Út',
    desc: 'Xưng hô phổ biến ở Nam Bộ và miền Tây',
  },
];

const REGION_CHANGE_EVENT = 'giapha-kinship-region-change';

function subscribeRegion(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KINSHIP_REGION_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(REGION_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(REGION_CHANGE_EVENT, callback);
  };
}

function getRegionSnapshot(): KinshipRegionOption {
  if (typeof window === 'undefined') return 'bac';
  const saved = window.localStorage.getItem(KINSHIP_REGION_STORAGE_KEY);
  if (saved === 'bac' || saved === 'trung' || saved === 'nam') {
    return saved;
  }
  return 'bac';
}

function getRegionServerSnapshot(): KinshipRegionOption {
  return 'bac';
}

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeNoop, getClientMounted, getServerMounted);
  const region = useSyncExternalStore(
    subscribeRegion,
    getRegionSnapshot,
    getRegionServerSnapshot,
  );

  function handleSelectRegion(next: KinshipRegionOption) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(KINSHIP_REGION_STORAGE_KEY, next);
      window.dispatchEvent(new Event(REGION_CHANGE_EVENT));
    }
    const label = REGION_OPTIONS.find((r) => r.id === next)?.label ?? next;
    toast.success(`Đã đặt vùng miền xưng hô mặc định: ${label}`);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cài đặt ứng dụng</h1>
        <p className="text-muted-foreground">
          Tùy chỉnh giao diện, vùng miền xưng hô và quản lý sao lưu dữ liệu Gia Phả 365
        </p>
      </div>

      {/* Appearance / Theme */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-primary" />
            Giao diện hiển thị
          </CardTitle>
          <CardDescription>
            Chọn chế độ Sáng, Tối hoặc tự động đồng bộ theo hệ điều hành
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { id: 'light', label: 'Sáng', icon: Sun },
              { id: 'dark', label: 'Tối', icon: Moon },
              { id: 'system', label: 'Theo hệ thống', icon: Monitor },
            ].map((opt) => {
              const active = mounted && theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-primary bg-primary/5 text-foreground'
                      : 'border-border hover:bg-accent/50'
                  }`}
                >
                  <opt.icon className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-medium">{opt.label}</span>
                  {active && (
                    <Badge variant="secondary" className="ml-auto text-[11px]">
                      Đang chọn
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Default Kinship Region */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitMerge className="h-4 w-4 text-primary" />
            Vùng miền xưng hô mặc định
          </CardTitle>
          <CardDescription>
            Áp dụng tự động cho công cụ Tra danh xưng (có thể chuyển đổi nhanh bất kỳ lúc nào)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {REGION_OPTIONS.map((opt) => {
              const active = region === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectRegion(opt.id)}
                  className={`flex flex-col gap-1 rounded-lg border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{opt.label}</span>
                    {active && (
                      <Badge variant="default" className="text-[10px]">
                        Mặc định
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs font-medium text-primary/90">{opt.sample}</p>
                  <p className="text-xs text-muted-foreground">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Data, Backup & Lineage Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4 text-primary" />
            Dữ liệu, Sao lưu & Quyền riêng tư
          </CardTitle>
          <CardDescription>
            Xuất bản sao lưu định kỳ (CSV, GEDCOM 5.5.1, JSON) hoặc quản lý chi/nhánh, mã truy cập và nhật ký khôi phục 1-click của từng dòng họ
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/data">
              <Database className="mr-2 h-4 w-4" />
              Mở Trung tâm Xuất / Nhập dữ liệu
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/lineage">
              <Shield className="mr-2 h-4 w-4" />
              Cài đặt từng dòng họ (Bảo mật · Audit Log)
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Open Source About Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Heart className="h-4 w-4 text-rose-500" />
              Về Gia Phả 365
            </CardTitle>
            <Badge variant="secondary">100% Miễn phí · Mã nguồn mở</Badge>
          </div>
          <CardDescription>
            Toàn bộ tính năng — bao gồm cây gia phả 8 chế độ, in tranh phả đồ A4–A0, sách gia phả, lịch giỗ Âm lịch, quỹ họ, ký ức âm thanh và bản đồ mộ phần — đều miễn phí hoàn toàn, không paywall và không giới hạn số thành viên hay số dòng họ.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Kho mã nguồn:{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
              compasify/giapha-4.0
            </code>
          </span>
          <Button variant="outline" size="sm" asChild>
            <a
              href="https://github.com/compasify/giapha-4.0"
              target="_blank"
              rel="noreferrer"
            >
              Xem trên GitHub
              <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
