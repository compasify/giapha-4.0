'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  Coins,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLineages } from '@/hooks/use-lineages';
import {
  useAnnouncements,
  useCreateAnnouncement,
  useCreateFundEntry,
  useDeleteAnnouncement,
  useDeleteFundEntry,
  useFundEntries,
  useUpdateAnnouncement,
  useUpdateFundEntry,
} from '@/hooks/use-portal';
import type {
  AnnouncementCategory,
  FundEntry,
  FundEntryCategory,
  FundEntryType,
  LineageAnnouncement,
} from '@/types/portal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

const FUND_CATEGORIES: Record<FundEntryCategory, string> = {
  cong_duc: 'Công đức',
  khuyen_hoc: 'Khuyến học',
  tu_duong: 'Tu bổ Từ đường',
  gio_chap: 'Lễ giỗ / Họp họ',
  khac: 'Khác',
};

const ANN_CATEGORIES: Record<AnnouncementCategory, { label: string; cls: string }> = {
  hop_ho: { label: 'Họp họ', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  tin_vui: { label: 'Tin vui / Đỗ đạt', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  cao_pho: { label: 'Cáo phó / Tang lễ', cls: 'bg-stone-200 text-stone-900 border-stone-400' },
  thong_bao: { label: 'Thông báo chung', cls: 'bg-sky-100 text-sky-900 border-sky-300' },
};

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

function PortalContent() {
  const searchParams = useSearchParams();
  const initialLineageParam = parseInt(searchParams.get('lineage_id') ?? '0', 10);

  const { data: lineages, isLoading: lineagesLoading } = useLineages();
  const [selectedLineageId, setSelectedLineageId] = useState<number>(
    Number.isFinite(initialLineageParam) && initialLineageParam > 0 ? initialLineageParam : 0,
  );

  const effectiveLineageId = useMemo(() => {
    if (selectedLineageId > 0) return selectedLineageId;
    return lineages?.[0]?.id ?? 0;
  }, [selectedLineageId, lineages]);

  const { data: fundData, isLoading: fundLoading } = useFundEntries(effectiveLineageId);
  const { data: annData, isLoading: annLoading } = useAnnouncements(effectiveLineageId);

  const createFund = useCreateFundEntry(effectiveLineageId);
  const updateFund = useUpdateFundEntry(effectiveLineageId);
  const deleteFund = useDeleteFundEntry(effectiveLineageId);

  const createAnn = useCreateAnnouncement(effectiveLineageId);
  const updateAnn = useUpdateAnnouncement(effectiveLineageId);
  const deleteAnn = useDeleteAnnouncement(effectiveLineageId);

  // Filters
  const [fundTypeFilter, setFundTypeFilter] = useState<'all' | FundEntryType>('all');
  const [fundCategoryFilter, setFundCategoryFilter] = useState<'all' | FundEntryCategory>('all');
  const [annCategoryFilter, setAnnCategoryFilter] = useState<'all' | AnnouncementCategory>('all');

  // Fund modal state
  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<FundEntry | null>(null);
  const [entryType, setEntryType] = useState<FundEntryType>('income');
  const [fundCategory, setFundCategory] = useState<FundEntryCategory>('cong_duc');
  const [amount, setAmount] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fundNote, setFundNote] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [deleteFundTarget, setDeleteFundTarget] = useState<FundEntry | null>(null);

  // Announcement modal state
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<LineageAnnouncement | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('hop_ho');
  const [annPinned, setAnnPinned] = useState(false);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<LineageAnnouncement | null>(null);

  const filteredFundEntries = useMemo(() => {
    const entries = fundData?.entries ?? [];
    return entries.filter((e) => {
      if (fundTypeFilter !== 'all' && e.entry_type !== fundTypeFilter) return false;
      if (fundCategoryFilter !== 'all' && e.category !== fundCategoryFilter) return false;
      return true;
    });
  }, [fundData?.entries, fundTypeFilter, fundCategoryFilter]);

  const filteredAnnouncements = useMemo(() => {
    const list = annData?.announcements ?? [];
    const filtered =
      annCategoryFilter === 'all' ? list : list.filter((a) => a.category === annCategoryFilter);
    return [...filtered].sort((a, b) => {
      const pinA = a.is_pinned || a.pinned ? 1 : 0;
      const pinB = b.is_pinned || b.pinned ? 1 : 0;
      if (pinB !== pinA) return pinB - pinA;
      return new Date(b.published_at || b.created_at).getTime() -
        new Date(a.published_at || a.created_at).getTime();
    });
  }, [annData?.announcements, annCategoryFilter]);

  function openCreateFund() {
    setEditingFund(null);
    setEntryType('income');
    setFundCategory('cong_duc');
    setAmount('');
    setContributorName('');
    setEntryDate(new Date().toISOString().slice(0, 10));
    setFundNote('');
    setReceiptRef('');
    setFundModalOpen(true);
  }

  function openEditFund(entry: FundEntry) {
    setEditingFund(entry);
    setEntryType(entry.entry_type);
    setFundCategory(entry.category);
    setAmount(String(entry.amount));
    setContributorName(entry.contributor_name || '');
    setEntryDate(entry.entry_date?.slice(0, 10) || new Date().toISOString().slice(0, 10));
    setFundNote(entry.description || entry.note || '');
    setReceiptRef(entry.receipt_ref || '');
    setFundModalOpen(true);
  }

  async function handleSaveFund(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmt = parseInt(amount.replace(/\D/g, ''), 10);
    if (!parsedAmt || parsedAmt <= 0) {
      toast.error('Vui lòng nhập số tiền hợp lệ');
      return;
    }

    const payload = {
      entry_type: entryType,
      category: fundCategory,
      amount: parsedAmt,
      contributor_name: contributorName.trim() || null,
      entry_date: entryDate,
      description: fundNote.trim() || null,
      note: fundNote.trim() || null,
      receipt_ref: receiptRef.trim() || null,
    };

    try {
      if (editingFund) {
        await updateFund.mutateAsync({ id: editingFund.id, payload });
        toast.success('Đã cập nhật khoản thu/chi');
      } else {
        await createFund.mutateAsync(payload);
        toast.success('Đã ghi nhận khoản thu/chi vào sổ quỹ dòng họ');
      }
      setFundModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu khoản thu/chi');
    }
  }

  async function confirmDeleteFund() {
    if (!deleteFundTarget) return;
    try {
      await deleteFund.mutateAsync(deleteFundTarget.id);
      toast.success('Đã xóa khoản ghi thu/chi');
      setDeleteFundTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa khoản ghi');
    }
  }

  function openCreateAnn() {
    setEditingAnn(null);
    setAnnTitle('');
    setAnnContent('');
    setAnnCategory('hop_ho');
    setAnnPinned(false);
    setAnnModalOpen(true);
  }

  function openEditAnn(ann: LineageAnnouncement) {
    setEditingAnn(ann);
    setAnnTitle(ann.title);
    setAnnContent(ann.content || ann.body || '');
    setAnnCategory(ann.category);
    setAnnPinned(Boolean(ann.is_pinned ?? ann.pinned));
    setAnnModalOpen(true);
  }

  async function handleSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) {
      toast.error('Vui lòng nhập tiêu đề và nội dung thông báo');
      return;
    }
    const payload = {
      title: annTitle.trim(),
      content: annContent.trim(),
      category: annCategory,
      is_pinned: annPinned,
    };

    try {
      if (editingAnn) {
        await updateAnn.mutateAsync({ id: editingAnn.id, payload });
        toast.success('Đã cập nhật thông báo');
      } else {
        await createAnn.mutateAsync(payload);
        toast.success('Đã đăng bài lên bảng tin dòng họ');
      }
      setAnnModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu thông báo');
    }
  }

  async function confirmDeleteAnn() {
    if (!deleteAnnTarget) return;
    try {
      await deleteAnn.mutateAsync(deleteAnnTarget.id);
      toast.success('Đã xóa thông báo');
      setDeleteAnnTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa thông báo');
    }
  }

  const ready = effectiveLineageId > 0;
  const canManageFund = fundData?.can_manage ?? true;
  const canManageAnn = annData?.can_manage ?? true;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Cổng Dòng Họ — Quỹ Họ &amp; Bảng Tin
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Minh bạch thu–chi quỹ khuyến học, ghi danh bảng vàng công đức và thông báo họp họ, tin
            vui cho toàn thể con cháu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lineagesLoading ? (
            <Skeleton className="h-9 w-56" />
          ) : (
            <Select
              value={effectiveLineageId > 0 ? String(effectiveLineageId) : ''}
              onValueChange={(v) => setSelectedLineageId(parseInt(v, 10))}
            >
              <SelectTrigger className="w-60">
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
      </div>

      {!ready ? (
        <div className="rounded-2xl border border-dashed py-16 text-center text-sm text-muted-foreground">
          Chọn hoặc tạo gia phả trước để quản lý quỹ họ và bảng tin.
        </div>
      ) : (
        <Tabs defaultValue="fund" className="space-y-5">
          <TabsList className="grid h-auto w-full max-w-md grid-cols-2 p-1">
            <TabsTrigger value="fund" className="gap-1.5 text-xs sm:text-sm">
              <Wallet className="h-3.5 w-3.5" />
              Quỹ Họ &amp; Công Đức
            </TabsTrigger>
            <TabsTrigger value="news" className="gap-1.5 text-xs sm:text-sm">
              <Megaphone className="h-3.5 w-3.5" />
              Bảng Tin Dòng Họ ({annData?.announcements.length ?? 0})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: CLAN FUND & HONOR ROLL */}
          <TabsContent value="fund" className="mt-0 space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card className="border-emerald-200/80 bg-emerald-50/40 shadow-2xs dark:bg-emerald-950/20">
                <CardContent className="p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Tổng Thu / Công Đức
                  </p>
                  <p className="mt-1 text-2xl font-bold text-emerald-950 dark:text-emerald-100">
                    {formatVnd(fundData?.summary.total_income ?? 0)}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-red-200/70 bg-red-50/35 shadow-2xs dark:bg-red-950/20">
                <CardContent className="p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-red-900 dark:text-red-300">
                    <TrendingDown className="h-3.5 w-3.5" />
                    Tổng Chi Tiêu
                  </p>
                  <p className="mt-1 text-2xl font-bold text-red-950 dark:text-red-100">
                    {formatVnd(fundData?.summary.total_expense ?? 0)}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-amber-200/80 bg-amber-50/45 shadow-2xs dark:bg-amber-950/20">
                <CardContent className="p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-amber-900 dark:text-amber-300">
                    <Coins className="h-3.5 w-3.5" />
                    Số Dư Quỹ Hiện Tại
                  </p>
                  <p className="mt-1 text-2xl font-bold text-amber-950 dark:text-amber-100">
                    {formatVnd(fundData?.summary.balance ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={fundTypeFilter}
                  onValueChange={(v) => setFundTypeFilter(v as 'all' | FundEntryType)}
                >
                  <SelectTrigger className="h-8 w-36 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả loại</SelectItem>
                    <SelectItem value="income">Thu / Công đức</SelectItem>
                    <SelectItem value="expense">Chi tiêu</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={fundCategoryFilter}
                  onValueChange={(v) => setFundCategoryFilter(v as 'all' | FundEntryCategory)}
                >
                  <SelectTrigger className="h-8 w-44 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Mọi hạng mục</SelectItem>
                    {(Object.entries(FUND_CATEGORIES) as [FundEntryCategory, string][]).map(
                      ([k, lbl]) => (
                        <SelectItem key={k} value={k}>
                          {lbl}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              {canManageFund && (
                <Button size="sm" onClick={openCreateFund} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Ghi khoản thu / chi
                </Button>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Ledger */}
              <Card className="shadow-sm lg:col-span-8">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Sổ sao kê thu – chi minh bạch ({filteredFundEntries.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {fundLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                    </div>
                  ) : filteredFundEntries.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Chưa có khoản thu/chi nào khớp bộ lọc.
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {filteredFundEntries.map((e) => {
                        const desc = e.description || e.note;
                        return (
                          <li
                            key={e.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-foreground">
                                  {e.contributor_name || FUND_CATEGORIES[e.category]}
                                </span>
                                <Badge variant="outline" className="h-5 text-[10px]">
                                  {FUND_CATEGORIES[e.category]}
                                </Badge>
                                <span className="text-[11px] text-muted-foreground">
                                  {new Date(e.entry_date).toLocaleDateString('vi-VN')}
                                </span>
                                {e.receipt_ref && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                    #{e.receipt_ref}
                                  </span>
                                )}
                              </div>
                              {desc && <p className="text-muted-foreground">{desc}</p>}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-sm font-bold tabular-nums ${
                                  e.entry_type === 'income' ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {e.entry_type === 'income' ? '+' : '-'}
                                {formatVnd(e.amount)}
                              </span>
                              {canManageFund && (
                                <>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                    onClick={() => openEditFund(e)}
                                    title="Chỉnh sửa"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setDeleteFundTarget(e)}
                                    title="Xóa"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {/* Honor Roll */}
              <Card className="border-amber-200/80 bg-gradient-to-b from-amber-50/45 to-card shadow-sm lg:col-span-4 dark:from-amber-950/20">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base text-amber-950 dark:text-amber-200">
                    <Award className="h-4.5 w-4.5 text-amber-700" />
                    Bảng Vàng Công Đức
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Tri ân các cá nhân, gia đình đóng góp xây dựng dòng họ &amp; khuyến học.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!fundData?.honor_roll.length ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      Chưa có danh sách công đức.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {fundData.honor_roll.map((h, idx) => (
                        <li
                          key={h.contributor_name}
                          className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/60 bg-background/85 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-900">
                              {idx + 1}
                            </span>
                            <span className="truncate font-medium text-foreground">
                              {h.contributor_name}
                            </span>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-amber-900 dark:text-amber-300">
                            {formatVnd(h.total_amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TAB 2: CLAN ANNOUNCEMENTS */}
          <TabsContent value="news" className="mt-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'Tất cả'],
                    ['hop_ho', ANN_CATEGORIES.hop_ho.label],
                    ['tin_vui', ANN_CATEGORIES.tin_vui.label],
                    ['cao_pho', ANN_CATEGORIES.cao_pho.label],
                    ['thong_bao', ANN_CATEGORIES.thong_bao.label],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAnnCategoryFilter(key)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      annCategoryFilter === key
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {canManageAnn && (
                <Button size="sm" onClick={openCreateAnn} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Đăng thông báo
                </Button>
              )}
            </div>

            {annLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
              </div>
            ) : filteredAnnouncements.length === 0 ? (
              <Card className="border-dashed shadow-none">
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  Chưa có thông báo nào trên bảng tin dòng họ.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredAnnouncements.map((a) => {
                  const meta = ANN_CATEGORIES[a.category] || ANN_CATEGORIES.thong_bao;
                  const isPinned = Boolean(a.is_pinned ?? a.pinned);
                  const bodyText = a.content || a.body;

                  return (
                    <Card
                      key={a.id}
                      className={`shadow-2xs ${
                        isPinned
                          ? 'border-amber-300 bg-amber-50/35 dark:bg-amber-950/20'
                          : 'border-border/80'
                      }`}
                    >
                      <CardContent className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isPinned && (
                                <Badge className="gap-1 bg-amber-600 text-[10px] text-white hover:bg-amber-600">
                                  <Pin className="h-2.5 w-2.5" />
                                  Ghim
                                </Badge>
                              )}
                              <Badge variant="outline" className={`text-[10px] ${meta.cls}`}>
                                {meta.label}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {a.author_name ? `Đăng bởi ${a.author_name} · ` : ''}
                                {new Date(a.published_at || a.created_at).toLocaleDateString(
                                  'vi-VN',
                                )}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-foreground">{a.title}</h3>
                          </div>

                          {canManageAnn && (
                            <div className="flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-amber-700"
                                title={isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                                onClick={() =>
                                  updateAnn
                                    .mutateAsync({
                                      id: a.id,
                                      payload: { is_pinned: !isPinned },
                                    })
                                    .then(() =>
                                      toast.success(isPinned ? 'Đã bỏ ghim' : 'Đã ghim lên đầu'),
                                    )
                                }
                              >
                                <Pin className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                title="Chỉnh sửa"
                                onClick={() => openEditAnn(a)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                title="Xóa"
                                onClick={() => setDeleteAnnTarget(a)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
                          {bodyText}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Fund Create/Edit Dialog */}
      <Dialog open={fundModalOpen} onOpenChange={setFundModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingFund ? 'Chỉnh sửa khoản thu / chi' : 'Ghi nhận khoản thu / chi mới'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveFund} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Loại giao dịch</Label>
                <Select
                  value={entryType}
                  onValueChange={(v) => setEntryType(v as FundEntryType)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Thu / Công đức (+)</SelectItem>
                    <SelectItem value="expense">Chi tiêu (-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hạng mục</Label>
                <Select
                  value={fundCategory}
                  onValueChange={(v) => setFundCategory(v as FundEntryCategory)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(FUND_CATEGORIES) as [FundEntryCategory, string][]).map(
                      ([k, lbl]) => (
                        <SelectItem key={k} value={k}>
                          {lbl}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Số tiền (VNĐ) *</Label>
                <Input
                  placeholder="VD: 1000000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Ngày ghi nhận *</Label>
                <Input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">
                  {entryType === 'income' ? 'Người / Gia đình công đức' : 'Đơn vị / Nội dung nhận chi'}
                </Label>
                <Input
                  placeholder="VD: Gia đình ông Nguyễn Văn A"
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Số biên lai / Chứng từ (tùy chọn)</Label>
                <Input
                  placeholder="VD: PT-2026-01"
                  value={receiptRef}
                  onChange={(e) => setReceiptRef(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Diễn giải chi tiết</Label>
              <Textarea
                rows={3}
                placeholder="VD: Công đức tu bổ mái ngói Từ đường"
                value={fundNote}
                onChange={(e) => setFundNote(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setFundModalOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createFund.isPending || updateFund.isPending}>
                {createFund.isPending || updateFund.isPending ? 'Đang lưu...' : 'Lưu vào sổ quỹ'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Announcement Create/Edit Dialog */}
      <Dialog open={annModalOpen} onOpenChange={setAnnModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAnn ? 'Chỉnh sửa thông báo' : 'Đăng bài lên Bảng Tin Dòng Họ'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAnnouncement} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Tiêu đề *</Label>
              <Input
                placeholder="VD: Thông báo lịch họp họ & trao thưởng khuyến học đầu Xuân"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Phân loại</Label>
              <Select
                value={annCategory}
                onValueChange={(v) => setAnnCategory(v as AnnouncementCategory)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(ANN_CATEGORIES) as [AnnouncementCategory, { label: string }][]).map(
                    ([k, meta]) => (
                      <SelectItem key={k} value={k}>
                        {meta.label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Nội dung chi tiết *</Label>
              <Textarea
                rows={5}
                placeholder="Ghi rõ thời gian, địa điểm, chương trình..."
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                required
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch checked={annPinned} onCheckedChange={setAnnPinned} />
              Ghim thông báo lên đầu bảng tin
            </label>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setAnnModalOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createAnn.isPending || updateAnn.isPending}>
                {createAnn.isPending || updateAnn.isPending
                  ? 'Đang lưu...'
                  : editingAnn
                    ? 'Lưu thay đổi'
                    : 'Đăng thông báo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Fund Confirmation */}
      <AlertDialog
        open={Boolean(deleteFundTarget)}
        onOpenChange={(o) => !o && setDeleteFundTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa khoản thu/chi?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa khoản ghi{' '}
              <strong>
                {deleteFundTarget
                  ? `${deleteFundTarget.contributor_name || FUND_CATEGORIES[deleteFundTarget.category]} (${formatVnd(deleteFundTarget.amount)})`
                  : ''}
              </strong>
              ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteFund}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Announcement Confirmation */}
      <AlertDialog
        open={Boolean(deleteAnnTarget)}
        onOpenChange={(o) => !o && setDeleteAnnTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa thông báo?</AlertDialogTitle>
            <AlertDialogDescription>
              Thông báo “{deleteAnnTarget?.title}” sẽ bị xóa khỏi bảng tin dòng họ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteAnn}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-8 w-72" />
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}
