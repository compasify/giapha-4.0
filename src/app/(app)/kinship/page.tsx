'use client';

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, ChevronDown, GitMerge, Search, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLineages } from '@/hooks/use-lineages';
import { useFamilyTreeData } from '@/hooks/use-family-tree-data';
import {
  calculateKinship,
  KINSHIP_REGIONS,
  type KinshipRegion,
} from '@/lib/xung-ho';
import type { FamilyChartDatum } from '@/lib/transforms/family-chart-transform';

const REGION_STORAGE_KEY = 'giapha_kinship_region';

function isValidRegion(val: string | null): val is KinshipRegion {
  return val === 'bac' || val === 'trung' || val === 'nam';
}

function subscribeRegionStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('giapha-kinship-region-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('giapha-kinship-region-change', callback);
  };
}

function getRegionSnapshot(): KinshipRegion {
  try {
    const saved = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (isValidRegion(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'bac';
}

function getServerRegionSnapshot(): KinshipRegion {
  return 'bac';
}

interface SearchablePersonPickerProps {
  label: string;
  value: string;
  onChange: (id: string) => void;
  options: FamilyChartDatum[];
  excludeId?: string;
}

function SearchablePersonPicker({
  label,
  value,
  onChange,
  options,
  excludeId,
}: SearchablePersonPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selected = useMemo(
    () => options.find((o) => o.id === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return options.filter((o) => {
      if (o.id === excludeId) return false;
      if (!needle) return true;
      const hay = [
        o.data.full_name,
        o.data.generation_number ? `đời ${o.data.generation_number}` : '',
        o.data.birth_year ? String(o.data.birth_year) : '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [options, excludeId, search]);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <span className={selected ? 'truncate font-medium' : 'truncate text-muted-foreground'}>
          {selected
            ? `${selected.data.full_name}${selected.data.generation_number ? ` (Đời ${selected.data.generation_number})` : ''}`
            : 'Tìm & chọn thành viên...'}
        </span>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          {value && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Bỏ chọn"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </div>
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-lg border bg-popover p-2 shadow-lg">
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Gõ tên, số đời hoặc năm sinh..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Không tìm thấy thành viên
              </p>
            ) : (
              filtered.map((o) => {
                const isActive = o.id === value;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onChange(o.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-primary text-primary-foreground font-medium'
                        : 'hover:bg-accent'
                    }`}
                  >
                    <span className="truncate">{o.data.full_name || o.id}</span>
                    <span
                      className={`shrink-0 text-[10px] ${
                        isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'
                      }`}
                    >
                      {[
                        o.data.generation_number ? `Đời ${o.data.generation_number}` : null,
                        o.data.birth_year ? String(o.data.birth_year) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function KinshipPageContent() {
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

  const { data: treeData, isLoading } = useFamilyTreeData(selectedLineageId);

  const [personA, setPersonA] = useState<string>('');
  const [personB, setPersonB] = useState<string>('');
  const storedRegion = useSyncExternalStore(
    subscribeRegionStorage,
    getRegionSnapshot,
    getServerRegionSnapshot,
  );
  const [regionOverride, setRegionOverride] = useState<KinshipRegion | null>(null);
  const region = regionOverride ?? storedRegion;

  function handleRegionChange(next: KinshipRegion) {
    setRegionOverride(next);
    try {
      window.localStorage.setItem(REGION_STORAGE_KEY, next);
      window.dispatchEvent(new Event('giapha-kinship-region-change'));
    } catch {
      // Ignore storage access errors
    }
  }

  function handleLineageChange(nextId: number) {
    setManualLineageId(nextId);
    setPersonA('');
    setPersonB('');
  }

  function handleSwap() {
    setPersonA(personB);
    setPersonB(personA);
  }

  const options = useMemo(() => {
    const list = treeData?.data ?? [];
    return [...list].sort((x, y) =>
      (x.data.full_name || '').localeCompare(y.data.full_name || '', 'vi'),
    );
  }, [treeData]);

  const resultAB = useMemo(() => {
    if (!personA || !personB || personA === personB || !treeData?.data) return null;
    return calculateKinship(personA, personB, treeData.data, region);
  }, [personA, personB, treeData, region]);

  const resultBA = useMemo(() => {
    if (!personA || !personB || personA === personB || !treeData?.data) return null;
    return calculateKinship(personB, personA, treeData.data, region);
  }, [personA, personB, treeData, region]);

  const nameOf = (id: string) =>
    options.find((o) => o.id === id)?.data.full_name || `#${id}`;

  const activeRegionInfo = KINSHIP_REGIONS.find((r) => r.id === region);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tra cứu danh xưng</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Chọn hai thành viên để tra cách xưng hô hai chiều theo phương ngữ Bắc · Trung · Nam.
          </p>
        </div>

        {linLoading ? (
          <Skeleton className="h-9 w-56" />
        ) : (
          <Select
            value={selectedLineageId > 0 ? String(selectedLineageId) : ''}
            onValueChange={(v) => handleLineageChange(parseInt(v, 10))}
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
        <Skeleton className="h-52 rounded-xl" />
      ) : selectedLineageId <= 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
          <p className="text-sm">Chưa có dòng họ nào. Tạo gia phả trước để tra cứu danh xưng.</p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/lineage/new">Tạo dòng họ mới</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Regional Dialect Selector */}
          <Card>
            <CardContent className="pt-4 pb-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Phương ngữ xưng hô
                </span>
                {activeRegionInfo && (
                  <span className="text-xs text-muted-foreground">
                    {activeRegionInfo.description}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {KINSHIP_REGIONS.map((r) => (
                  <Button
                    key={r.id}
                    type="button"
                    size="sm"
                    variant={region === r.id ? 'default' : 'outline'}
                    className="text-xs"
                    onClick={() => handleRegionChange(r.id)}
                  >
                    {r.label}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Searchable Pickers + Swap Button */}
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] items-end">
            <SearchablePersonPicker
              label="Người A"
              value={personA}
              onChange={setPersonA}
              options={options}
              excludeId={personB}
            />

            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleSwap}
                disabled={!personA && !personB}
                title="Đổi vị trí A ↔ B"
                aria-label="Đổi vị trí Người A và Người B"
                className="h-10 w-10"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            </div>

            <SearchablePersonPicker
              label="Người B"
              value={personB}
              onChange={setPersonB}
              options={options}
              excludeId={personA}
            />
          </div>

          {/* Bidirectional Kinship Result */}
          {personA && personB && personA !== personB && (
            <Card className="bg-gradient-to-br from-primary/5 via-background to-amber-50/50 dark:to-amber-950/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span className="flex items-center gap-2">
                    <GitMerge className="h-4 w-4 text-primary" />
                    Kết quả xưng hô ({activeRegionInfo?.label})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {resultAB || resultBA ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      {/* A calls B */}
                      <div className="rounded-xl border bg-background p-5 text-center shadow-sm">
                        <p className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">{nameOf(personA)}</span>
                          {' gọi '}
                          <span className="font-semibold text-foreground">{nameOf(personB)}</span>
                          {' là'}
                        </p>
                        <p className="mt-2 text-3xl font-bold tracking-tight text-primary">
                          {resultAB?.term ?? '—'}
                        </p>
                        {resultAB?.description && (
                          <p className="mt-2 text-xs text-muted-foreground">
                            {resultAB.description}
                          </p>
                        )}
                      </div>

                      {/* B calls A */}
                      <div className="rounded-xl border bg-background p-5 text-center shadow-sm">
                        <p className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">{nameOf(personB)}</span>
                          {' gọi '}
                          <span className="font-semibold text-foreground">{nameOf(personA)}</span>
                          {' là'}
                        </p>
                        <p className="mt-2 text-3xl font-bold tracking-tight text-amber-700 dark:text-amber-400">
                          {resultBA?.term ?? '—'}
                        </p>
                        {resultBA?.description && (
                          <p className="mt-2 text-xs text-muted-foreground">
                            {resultBA.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Step-by-step lineage path */}
                    {resultAB && resultAB.path.length > 0 && (
                      <div className="rounded-lg border bg-background/80 p-4">
                        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Đường dẫn quan hệ ({resultAB.path.length} bước)
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[personA, ...resultAB.path].map((stepId, idx) => (
                            <span
                              key={`${stepId}-${idx}`}
                              className="inline-flex items-center gap-1.5"
                            >
                              {idx > 0 && <span className="text-muted-foreground text-xs">→</span>}
                              <Link href={`/person/${stepId}`}>
                                <Badge
                                  variant={
                                    idx === 0 || idx === resultAB.path.length
                                      ? 'default'
                                      : 'secondary'
                                  }
                                  className="cursor-pointer font-normal hover:opacity-85"
                                >
                                  {nameOf(stepId)}
                                </Badge>
                              </Link>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Không tìm thấy đường quan hệ kết nối giữa{' '}
                    <strong className="text-foreground">{nameOf(personA)}</strong> và{' '}
                    <strong className="text-foreground">{nameOf(personB)}</strong> trong dữ liệu hiện có.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {options.length < 2 && (
            <div className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-sm text-muted-foreground">
              <Users className="h-4 w-4 shrink-0" />
              Cần ít nhất 2 thành viên trên cây gia phả để tra cứu danh xưng.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function KinshipPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-52 w-full" />
        </div>
      }
    >
      <KinshipPageContent />
    </Suspense>
  );
}
