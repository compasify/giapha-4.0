'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarDays,
  Download,
  MapPin,
  Printer,
  ScrollText,
  TreePine,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLineages } from '@/hooks/use-lineages';
import {
  bookToPlainText,
  generateFamilyBook,
  type BookAnniversaryEntry,
} from '@/lib/genealogy/book-generator';
import {
  printFamilyBook,
  type BookCoverTheme,
  type BookPaperSize,
} from '@/lib/export/book-print-html';
import { resolveAnniversaries } from '@/lib/lunar/anniversary-resolver';
import { TreePersonAvatar } from '@/components/tree/tree-avatar-helpers';
import type { ApiResponse } from '@/types/api';
import type { Person } from '@/types/person';
import type { Relationship } from '@/types/relationship';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const COVER_THEMES: Record<
  BookCoverTheme,
  {
    label: string;
    outerClass: string;
    borderClass: string;
    titleClass: string;
    subClass: string;
    sealClass: string;
    bgImage?: string;
  }
> = {
  'hoang-kim': {
    label: 'Hoàng Kim Lưỡng Long',
    outerClass: 'bg-[#fbf4e1] text-[#451d0d]',
    borderClass: 'border-[#b6822d]',
    titleClass: 'text-[#6e1a12]',
    subClass: 'text-[#6b461f]',
    sealClass: 'border-[#9e231b] text-[#9e231b] bg-[#9e231b]/5',
    bgImage: '/templates/gia-pha/hoang-kim-luong-long.jpg',
  },
  'son-son': {
    label: 'Sơn Son Thếp Vàng',
    outerClass:
      'bg-gradient-to-b from-[#6e1111] via-[#5c0d0d] to-[#470909] text-[#fbe9be]',
    borderClass: 'border-[#dfb252]',
    titleClass: 'text-[#ffe6a3]',
    subClass: 'text-[#f2d493]/90',
    sealClass: 'border-[#e6ba5c] text-[#ffe6a3] bg-[#e6ba5c]/10',
  },
  'giay-do': {
    label: 'Giấy Dó Cổ Điển',
    outerClass: 'bg-[#faf4e8] text-[#2a1f16]',
    borderClass: 'border-[#8d7452]',
    titleClass: 'text-[#2b1a10]',
    subClass: 'text-[#6b553b]',
    sealClass: 'border-[#a5281e] text-[#a5281e] bg-[#a5281e]/5',
  },
};

async function proxyFetch<T>(path: string): Promise<T> {
  const res = await fetch(`/api/proxy${path}`, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `Lỗi ${res.status}`);
  }
  return res.json();
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function BookPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: lineages, isLoading: lineagesLoading } = useLineages();

  const queryLineageId = Number(searchParams.get('lineage_id') || 0);
  const [selectedLineageId, setSelectedLineageId] = useState<number>(
    queryLineageId > 0 ? queryLineageId : 0,
  );

  useEffect(() => {
    if (queryLineageId > 0 && queryLineageId !== selectedLineageId) {
      setSelectedLineageId(queryLineageId);
    }
  }, [queryLineageId, selectedLineageId]);

  const activeLineageId = useMemo(() => {
    if (!lineages || lineages.length === 0) return 0;
    if (
      selectedLineageId > 0 &&
      lineages.some((l) => l.id === selectedLineageId)
    ) {
      return selectedLineageId;
    }
    return lineages[0].id;
  }, [lineages, selectedLineageId]);

  const activeLineage = useMemo(
    () => lineages?.find((l) => l.id === activeLineageId) ?? null,
    [lineages, activeLineageId],
  );

  const { data: persons, isLoading: personsLoading } = useQuery<Person[]>({
    queryKey: ['book-persons', activeLineageId],
    queryFn: () =>
      proxyFetch<ApiResponse<Person[]>>(
        `/lineages/${activeLineageId}/persons?per_page=500`,
      ).then((r) => r.data ?? []),
    enabled: activeLineageId > 0,
  });

  const { data: relationships, isLoading: relsLoading } = useQuery<
    Relationship[]
  >({
    queryKey: ['book-relationships', activeLineageId],
    queryFn: () =>
      proxyFetch<ApiResponse<Relationship[]>>(
        `/lineages/${activeLineageId}/relationships?per_page=500`,
      ).then((r) => r.data ?? []),
    enabled: activeLineageId > 0,
  });

  const [paperSize, setPaperSize] = useState<BookPaperSize>('A4');
  const [coverTheme, setCoverTheme] = useState<BookCoverTheme>('hoang-kim');
  const [includeAvatars, setIncludeAvatars] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);
  const [includeGioAppendix, setIncludeGioAppendix] = useState(true);
  const [printing, setPrinting] = useState(false);

  const anniversaries: BookAnniversaryEntry[] = useMemo(() => {
    if (!persons || persons.length === 0) return [];
    const resolved = resolveAnniversaries(persons, {
      lineageName: activeLineage?.name,
    });
    return resolved.map((item) => ({
      person_id: item.person_id,
      full_name: item.full_name,
      ten_huy: item.ten_huy,
      generation_number: item.generation_number,
      lunar_label: item.lunar_label,
      next_solar_display: item.next_solar_display,
      burial_place: item.burial_place,
    }));
  }, [persons, activeLineage?.name]);

  const book = useMemo(() => {
    if (!persons) return null;
    return generateFamilyBook(
      persons,
      relationships ?? [],
      activeLineage?.name ?? 'Gia phả',
      {
        originStory: activeLineage?.origin_story,
        description: activeLineage?.description,
        originLocation: activeLineage?.origin_location,
        anniversaries,
      },
    );
  }, [persons, relationships, activeLineage, anniversaries]);

  const loading =
    lineagesLoading || (activeLineageId > 0 && (personsLoading || relsLoading));
  const theme = COVER_THEMES[coverTheme];
  const currentYear = new Date().getFullYear();

  function handleLineageChange(val: string) {
    const id = Number(val);
    if (!id) return;
    setSelectedLineageId(id);
    router.replace(`/book?lineage_id=${id}`);
  }

  async function handlePrintPdf() {
    if (!book) return;
    setPrinting(true);
    try {
      await printFamilyBook({
        lineageName: activeLineage?.name ?? 'Gia Phả Dòng Họ',
        originLocation: activeLineage?.origin_location,
        originStory: activeLineage?.origin_story,
        description: activeLineage?.description,
        totalPersons: persons?.length ?? 0,
        chapters: book.chapters,
        anniversaries,
        paperSize,
        coverTheme,
        includeAvatars,
        includeToc,
        includeGioAppendix,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể mở hộp thoại in sách.',
      );
    } finally {
      setPrinting(false);
    }
  }

  function handleDownloadTxt() {
    if (!book) return;
    downloadTextFile(
      `sach-gia-pha-${activeLineage?.slug || activeLineageId}.txt`,
      bookToPlainText(book),
    );
    toast.success('Đã tải xuống bản văn bản Sách Gia Phả (.txt)');
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <BookOpen className="size-6 text-primary" />
            Sách Gia Phả Chuẩn In Ấn
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Biên soạn tự động theo từng thế hệ kèm bìa truyền thống, phả ký, mục
            lục và bảng ngày giỗ — xuất PDF khổ A4 / A5 sắc nét.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lineages && lineages.length > 0 && (
            <Select
              value={String(activeLineageId)}
              onValueChange={handleLineageChange}
            >
              <SelectTrigger className="h-9 w-52 bg-background text-xs">
                <SelectValue placeholder="Chọn gia phả..." />
              </SelectTrigger>
              <SelectContent>
                {lineages.map((l) => (
                  <SelectItem key={l.id} value={String(l.id)}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {book && book.chapters.length > 0 && (
            <>
              <Button
                size="sm"
                onClick={handlePrintPdf}
                disabled={printing}
                className="h-9 gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                {printing
                  ? 'Đang dàn trang...'
                  : `Xuất PDF / In Sách (${paperSize})`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadTxt}
                className="h-9 gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Tải TXT
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Dynamic @page size for vector print-to-PDF */}
      <style>{`
        @media print {
          @page {
            size: ${paperSize} portrait;
            margin: ${paperSize === 'A5' ? '12mm' : '16mm'};
          }
        }
      `}</style>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-[520px] w-full rounded-2xl" />
        </div>
      ) : !activeLineage ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <TreePine className="size-10 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              Chưa có dòng họ nào. Hãy tạo gia phả trước để biên soạn sách.
            </p>
            <Button asChild size="sm">
              <Link href="/lineage/new">Tạo gia phả mới</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !book || book.chapters.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <BookOpen className="size-10 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              Dòng họ <strong>{activeLineage.name}</strong> chưa có thành viên
              để biên soạn sách gia phả.
            </p>
            <Button asChild size="sm" variant="outline">
              <Link href={`/lineage/${activeLineage.id}`}>Mở cây gia phả</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Print Studio Configuration Panel */}
          <Card className="border-amber-200/80 bg-[#fcfaf5] shadow-sm print:hidden dark:bg-card">
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Mẫu bìa sách truyền thống
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      Object.entries(COVER_THEMES) as [
                        BookCoverTheme,
                        typeof theme,
                      ][]
                    ).map(([id, meta]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCoverTheme(id)}
                        className={`rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                          coverTheme === id
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                            : 'border-border bg-background text-foreground hover:border-primary/40'
                        }`}
                      >
                        {meta.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Khổ giấy đóng quyển
                  </Label>
                  <div className="flex gap-2">
                    {(['A4', 'A5'] as BookPaperSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setPaperSize(sz)}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                          paperSize === sz
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                            : 'border-border bg-background text-foreground hover:border-primary/40'
                        }`}
                      >
                        Khổ {sz}{' '}
                        <span className="text-[10px] text-muted-foreground">
                          ({sz === 'A4' ? '21 × 29.7cm' : '14.8 × 21cm'})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <Switch
                    checked={includeAvatars}
                    onCheckedChange={setIncludeAvatars}
                  />
                  Kèm ảnh chân dung
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <Switch
                    checked={includeToc}
                    onCheckedChange={setIncludeToc}
                  />
                  Kèm Mục lục theo Đời
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <Switch
                    checked={includeGioAppendix}
                    onCheckedChange={setIncludeGioAppendix}
                  />
                  Kèm Phụ lục Bảng Ngày Giỗ ({anniversaries.length})
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Printable Family Book Live Preview */}
          <article
            className={`mx-auto space-y-8 ${
              paperSize === 'A5' ? 'max-w-[620px]' : 'max-w-[820px]'
            }`}
          >
            {/* 1. COVER PAGE */}
            <section
              className={`relative overflow-hidden rounded-2xl border-2 p-8 shadow-md print:rounded-none print:shadow-none sm:p-12 ${theme.outerClass} ${theme.borderClass}`}
              style={{ minHeight: paperSize === 'A5' ? '560px' : '740px' }}
            >
              {theme.bgImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={theme.bgImage}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                />
              )}
              <div
                className={`relative flex h-full min-h-[inherit] flex-col items-center justify-between rounded-xl border-2 border-double p-6 text-center sm:p-10 ${theme.borderClass}`}
              >
                <div className="space-y-2">
                  <p
                    className={`text-xs font-semibold uppercase tracking-[0.28em] ${theme.subClass}`}
                  >
                    Tộc Phả Lưu Truyền
                  </p>
                  <div
                    className={`mx-auto h-px w-28 border-t ${theme.borderClass}`}
                  />
                </div>

                <div className="my-10 space-y-4">
                  <p
                    className={`font-serif text-sm uppercase tracking-[0.22em] ${theme.subClass}`}
                  >
                    Gia Phả
                  </p>
                  <h2
                    className={`font-serif text-3xl font-bold tracking-tight sm:text-5xl ${theme.titleClass}`}
                  >
                    {activeLineage.name}
                  </h2>
                  {activeLineage.origin_location && (
                    <p
                      className={`inline-flex items-center gap-1.5 text-sm font-medium ${theme.subClass}`}
                    >
                      <MapPin className="h-4 w-4" />
                      {activeLineage.origin_location}
                    </p>
                  )}
                  <div className="pt-4">
                    <span
                      className={`inline-block rounded-lg border-2 px-4 py-1.5 font-serif text-xs font-bold tracking-[0.25em] ${theme.sealClass}`}
                    >
                      UỐNG NƯỚC NHỚ NGUỒN
                    </span>
                  </div>
                </div>

                <div className={`space-y-1 text-xs ${theme.subClass}`}>
                  <p className="font-medium">
                    {persons?.length ?? 0} thành viên · {book.totalGenerations}{' '}
                    thế hệ
                  </p>
                  <p>Biên soạn &amp; lưu trữ tại Gia Phả 365 · Năm {currentYear}</p>
                </div>
              </div>
            </section>

            {/* 2. PHẢ KÝ & MỤC LỤC */}
            {(activeLineage.origin_story ||
              activeLineage.description ||
              includeToc) && (
              <section className="rounded-2xl border border-amber-200/80 bg-[#fffdf8] p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10">
                <div className="border-b-2 border-amber-800/20 pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-800">
                    Phần Mở Đầu
                  </p>
                  <h2 className="mt-1 flex items-center gap-2 font-serif text-2xl font-bold text-[#3b1f0e]">
                    <ScrollText className="h-5 w-5 text-amber-800" />
                    Phả Ký &amp; Mục Lục
                  </h2>
                </div>

                {(activeLineage.origin_story || activeLineage.description) && (
                  <div className="mt-5 space-y-2">
                    <h3 className="font-serif text-base font-semibold text-[#3b1f0e]">
                      Lời nói đầu &amp; Nguồn gốc dòng họ
                    </h3>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">
                      {activeLineage.origin_story || activeLineage.description}
                    </p>
                  </div>
                )}

                {includeToc && (
                  <div className="mt-6 space-y-2.5">
                    <h3 className="font-serif text-base font-semibold text-[#3b1f0e]">
                      Mục lục các thế hệ
                    </h3>
                    <div className="divide-y divide-dashed divide-amber-900/15 rounded-xl border border-amber-900/15 bg-amber-50/30 px-4">
                      {book.chapters.map((ch) => (
                        <a
                          key={ch.generation}
                          href={`#book-gen-${ch.generation}`}
                          className="flex items-center justify-between py-2.5 text-sm hover:text-primary"
                        >
                          <span className="font-medium text-stone-800">
                            Chương {ch.generation}: {ch.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {ch.entries.length} thành viên
                          </span>
                        </a>
                      ))}
                      {includeGioAppendix && anniversaries.length > 0 && (
                        <a
                          href="#book-gio-appendix"
                          className="flex items-center justify-between py-2.5 text-sm hover:text-primary"
                        >
                          <span className="font-medium text-amber-900">
                            Phụ lục: Bảng Tổng Hợp Ngày Giỗ Âm Trong Năm
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {anniversaries.length} ngày giỗ
                          </span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 3. GENERATION CHAPTERS */}
            {book.chapters.map((ch) => (
              <section
                key={ch.generation}
                id={`book-gen-${ch.generation}`}
                className="rounded-2xl border border-amber-200/80 bg-[#fffdf8] p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10"
              >
                <div className="mb-5 flex items-center justify-between border-b-2 border-amber-800/25 pb-2.5">
                  <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#5a1c12]">
                    <BookOpen className="h-4.5 w-4.5 text-amber-800" />
                    {ch.title}
                  </h2>
                  <Badge
                    variant="outline"
                    className="border-amber-800/25 text-xs text-amber-900"
                  >
                    {ch.entries.length} người
                  </Badge>
                </div>

                <div className="space-y-4">
                  {ch.entries.map((e, idx) => (
                    <div
                      key={e.person.id}
                      className="break-inside-avoid rounded-xl border border-stone-200/90 bg-white/90 p-4 print:border-stone-300"
                    >
                      <div className="flex items-start gap-3.5">
                        {includeAvatars && (
                          <TreePersonAvatar
                            src={e.person.avatar}
                            name={e.person.full_name || e.person.ten}
                            ho={e.person.ho}
                            ten={e.person.ten}
                            gender={e.person.gender}
                            isDeceased={!e.person.is_alive}
                            seed={e.person.id}
                            size="md"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-serif text-base font-bold text-stone-900">
                              <span className="mr-1.5 text-xs font-normal text-muted-foreground">
                                {ch.generation}.{idx + 1}
                              </span>
                              {e.person.full_name ||
                                [e.person.ho, e.person.ten_dem, e.person.ten]
                                  .filter(Boolean)
                                  .join(' ')}
                              {e.person.han_nom_name ? (
                                <span className="ml-2 text-sm font-normal text-amber-900">
                                  ({e.person.han_nom_name})
                                </span>
                              ) : null}
                            </h3>
                            <span className="text-[11px] text-muted-foreground">
                              {e.person.gender === 'male'
                                ? 'Nam'
                                : e.person.gender === 'female'
                                  ? 'Nữ'
                                  : ''}
                              {e.conGiap ? ` · ${e.conGiap}` : ''}
                              {!e.person.is_alive ? ' · Đã khuất' : ''}
                            </span>
                          </div>

                          {(e.person.ten_huy ||
                            e.person.ten_thuy ||
                            e.person.ten_hieu) && (
                            <p className="mt-1 text-xs text-amber-950">
                              {[
                                e.person.ten_huy
                                  ? `Tên húy: ${e.person.ten_huy}`
                                  : null,
                                e.person.ten_thuy
                                  ? `Tên thụy: ${e.person.ten_thuy}`
                                  : null,
                                e.person.ten_hieu
                                  ? `Tên hiệu: ${e.person.ten_hieu}`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}

                          <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs text-stone-700 sm:grid-cols-2">
                            <div>
                              <span className="font-semibold text-stone-500">
                                Sinh:{' '}
                              </span>
                              {e.birthLine}
                            </div>
                            {e.deathLine && (
                              <div>
                                <span className="font-semibold text-stone-500">
                                  Mất / Giỗ:{' '}
                                </span>
                                {e.deathLine}
                              </div>
                            )}
                            {e.fatherName && e.fatherName !== '—' && (
                              <div>
                                <span className="font-semibold text-stone-500">
                                  Cha:{' '}
                                </span>
                                {e.fatherName}
                              </div>
                            )}
                            {e.motherName && e.motherName !== '—' && (
                              <div>
                                <span className="font-semibold text-stone-500">
                                  Mẹ:{' '}
                                </span>
                                {e.motherName}
                              </div>
                            )}
                            {e.spouseNames.length > 0 && (
                              <div className="sm:col-span-2">
                                <span className="font-semibold text-stone-500">
                                  Phối ngẫu:{' '}
                                </span>
                                {e.spouseNames.join(', ')}
                              </div>
                            )}
                            {e.childrenNames.length > 0 && (
                              <div className="sm:col-span-2">
                                <span className="font-semibold text-stone-500">
                                  Con cái:{' '}
                                </span>
                                {e.childrenNames.join(', ')}
                              </div>
                            )}
                            {e.person.birth_place && (
                              <div>
                                <span className="font-semibold text-stone-500">
                                  Quê quán:{' '}
                                </span>
                                {e.person.birth_place}
                              </div>
                            )}
                            {e.person.burial_place && (
                              <div>
                                <span className="font-semibold text-stone-500">
                                  An táng:{' '}
                                </span>
                                {e.person.burial_place}
                              </div>
                            )}
                          </dl>

                          {e.person.biography && (
                            <p className="mt-2 border-t border-dashed border-stone-200 pt-2 text-xs leading-relaxed text-stone-700">
                              {e.person.biography}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}

            {/* 4. LUNAR DEATH ANNIVERSARY APPENDIX */}
            {includeGioAppendix && anniversaries.length > 0 && (
              <section
                id="book-gio-appendix"
                className="rounded-2xl border border-amber-200/80 bg-[#fffdf8] p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10"
              >
                <div className="mb-4 border-b-2 border-amber-800/25 pb-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-800">
                    Phụ Lục Nghi Lễ
                  </p>
                  <h2 className="mt-1 flex items-center gap-2 font-serif text-xl font-bold text-[#5a1c12]">
                    <CalendarDays className="h-4.5 w-4.5 text-amber-800" />
                    Bảng Tổng Hợp Ngày Giỗ Âm Trong Năm
                  </h2>
                </div>

                <div className="overflow-x-auto rounded-lg border border-amber-900/20">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-amber-50/80 text-amber-950">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Ngày Giỗ</th>
                        <th className="px-3 py-2 font-semibold">Họ Tên Cụ</th>
                        <th className="px-3 py-2 font-semibold">Đời</th>
                        <th className="px-3 py-2 font-semibold">
                          Dương Lịch Tới
                        </th>
                        <th className="px-3 py-2 font-semibold">Nơi An Táng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-900/10 bg-white">
                      {anniversaries.map((a) => (
                        <tr key={a.person_id}>
                          <td className="px-3 py-2 font-semibold text-amber-900">
                            {a.lunar_label}
                          </td>
                          <td className="px-3 py-2 font-medium text-stone-900">
                            {a.full_name}
                            {a.ten_huy ? ` (Húy: ${a.ten_huy})` : ''}
                          </td>
                          <td className="px-3 py-2">
                            {a.generation_number
                              ? `Đời ${a.generation_number}`
                              : '—'}
                          </td>
                          <td className="px-3 py-2 text-stone-700">
                            {a.next_solar_display || '—'}
                          </td>
                          <td className="px-3 py-2 text-stone-600">
                            {a.burial_place || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </article>
        </div>
      )}
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-[520px] w-full rounded-2xl" />
        </div>
      }
    >
      <BookPageContent />
    </Suspense>
  );
}
