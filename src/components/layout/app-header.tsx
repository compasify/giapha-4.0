'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Moon, Settings, Sun } from 'lucide-react';
import { useLineage } from '@/hooks/use-lineages';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { logoutAction } from '@/app/actions/auth-actions';
import { useAuthStore } from '@/stores/auth-store';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Bảng điều khiển',
  '/lineage': 'Dòng họ & Cây gia phả',
  '/person': 'Thành viên',
  '/directory': 'Danh bạ thành viên',
  '/events': 'Lịch Giỗ & Sự kiện',
  '/portal': 'Quỹ họ & Bảng tin',
  '/gallery': 'Thư viện Ảnh & Âm thanh',
  '/map': 'Bản đồ Mộ phần & Từ đường',
  '/book': 'Sách Gia Phả',
  '/kinship': 'Tra danh xưng',
  '/stats': 'Thống kê dòng họ',
  '/data': 'Xuất / Nhập dữ liệu',
  '/settings': 'Cài đặt',
};

export function AppHeader() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const { resolvedTheme, setTheme } = useTheme();

  // Extract lineage ID from /lineage/[id] paths
  const lineageIdMatch = pathname.match(/^\/lineage\/(\d+)/);
  const lineageId = lineageIdMatch ? Number(lineageIdMatch[1]) : 0;
  const { data: lineage } = useLineage(lineageId);

  const isLineageSettings = pathname.match(/^\/lineage\/\d+\/settings/);

  const pageTitle =
    lineageId > 0 && lineage?.name
      ? isLineageSettings
        ? `${lineage.name} — Cài đặt`
        : lineage.name
      : PAGE_TITLES[pathname] ??
        Object.entries(PAGE_TITLES).find(
          ([key]) => pathname === key || pathname.startsWith(`${key}/`),
        )?.[1] ??
        'Gia Phả 365';

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="h-4" />
      <h1 className="flex-1 truncate text-sm font-semibold">{pageTitle}</h1>

      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        title="Chuyển giao diện Sáng / Tối"
        aria-label="Chuyển giao diện Sáng / Tối"
      >
        <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Menu tài khoản"
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>
            <p className="truncate font-medium">{user?.name ?? 'Người dùng'}</p>
            <p className="truncate text-xs font-normal text-muted-foreground">
              {user?.email ?? ''}
            </p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span>Cài đặt ứng dụng</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <form action={logoutAction} className="w-full">
              <button type="submit" className="w-full text-left text-destructive">
                Đăng xuất
              </button>
            </form>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
