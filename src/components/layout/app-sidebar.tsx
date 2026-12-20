'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart2,
  BookMarked,
  CalendarDays,
  Contact,
  Database,
  GitMerge,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MapPin,
  Settings,
  TreePine,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { AppLogo } from '@/components/ui/app-logo';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { logoutAction } from '@/app/actions/auth-actions';
import { useAuthStore } from '@/stores/auth-store';

interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Tổng quan',
    items: [
      { title: 'Bảng điều khiển', href: '/dashboard', icon: LayoutDashboard, exact: true },
      { title: 'Dòng họ & Cây gia phả', href: '/lineage', icon: TreePine },
      { title: 'Thành viên', href: '/person', icon: Users },
      { title: 'Danh bạ', href: '/directory', icon: Contact },
    ],
  },
  {
    label: 'Sự kiện & Cộng đồng',
    items: [
      { title: 'Lịch Giỗ & Sự kiện', href: '/events', icon: CalendarDays },
      { title: 'Quỹ họ & Bảng tin', href: '/portal', icon: Wallet },
      { title: 'Thư viện Ảnh & Âm thanh', href: '/gallery', icon: ImageIcon },
      { title: 'Bản đồ Mộ phần', href: '/map', icon: MapPin },
    ],
  },
  {
    label: 'Công cụ & In ấn',
    items: [
      { title: 'Sách Gia Phả', href: '/book', icon: BookMarked },
      { title: 'Tra danh xưng', href: '/kinship', icon: GitMerge },
      { title: 'Thống kê dòng họ', href: '/stats', icon: BarChart2 },
      { title: 'Xuất/Nhập dữ liệu', href: '/data', icon: Database },
    ],
  },
  {
    label: 'Hệ thống',
    items: [{ title: 'Cài đặt', href: '/settings', icon: Settings }],
  },
];

function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppSidebar() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const { setOpenMobile } = useSidebar();

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <Sidebar>
      <SidebarHeader className="h-14 justify-center border-b px-4">
        <Link
          href="/dashboard"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-2 font-semibold"
        >
          <AppLogo size={36} />
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold">Gia Phả 365</span>
            <span className="text-[11px] font-normal text-muted-foreground">
              Mã nguồn mở · Miễn phí
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {NAV_SECTIONS.map((section, index) => (
          <div key={section.label}>
            {index > 0 && <SidebarSeparator />}
            <SidebarGroup>
              <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {section.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {section.items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isNavItemActive(pathname, item)}
                        tooltip={item.title}
                      >
                        <Link href={item.href} onClick={() => setOpenMobile(false)}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t p-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-sm font-medium">{user?.name ?? 'Người dùng'}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email ?? ''}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
