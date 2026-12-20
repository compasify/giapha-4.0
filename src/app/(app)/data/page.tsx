'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Upload,
  XCircle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useLineages } from '@/hooks/use-lineages';
import {
  downloadLineageCsv,
  downloadLineageGedcom,
  downloadLineageJsonBackup,
  downloadVietnameseCsvTemplate,
  previewCsvClient,
  previewGedcomClient,
  previewJsonBackupClient,
  useImportLineageData,
  useLineagePersonsAll,
  useLineageRelationshipsAll,
  type DataImportMode,
} from '@/hooks/use-data-exchange';
import type { ImportPersonPayload } from '@/lib/genealogy/types';

function formatBirthDeathSummary(p: ImportPersonPayload): string {
  const bYear = p.birth_date?.solar_year ?? p.birth_date?.lunar_year ?? p.birth_year;
  const dYear = p.death_date?.solar_year ?? p.death_date?.lunar_year ?? p.death_year;
  const birth = bYear ? String(bYear) : '?';
  const death = p.is_alive ? 'Còn sống' : dYear ? String(dYear) : 'Đã mất';
  return `${birth} – ${death}`;
}

function SamplePersonsTable({ persons }: { persons: ImportPersonPayload[] }) {
  if (persons.length === 0) return null;
  const previewRows = persons.slice(0, 20);
  return (
    <div className="space-y-1.5">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/60 text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Mã</th>
              <th className="px-3 py-2 font-medium">Họ tên</th>
              <th className="px-3 py-2 font-medium">Giới tính</th>
              <th className="px-3 py-2 font-medium">Đời</th>
              <th className="px-3 py-2 font-medium">Sinh / Mất</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {previewRows.map((p, idx) => (
              <tr key={`${p.tempId}-${idx}`}>
                <td className="px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
                  {p.tempId}
                </td>
                <td className="px-3 py-1.5 font-medium">
                  {[p.ho, p.ten_dem, p.ten].filter(Boolean).join(' ')}
                </td>
                <td className="px-3 py-1.5">
                  {p.gender === 'male' ? 'Nam' : p.gender === 'female' ? 'Nữ' : '—'}
                </td>
                <td className="px-3 py-1.5">
                  {p.generation_number ? `Đời ${p.generation_number}` : '—'}
                </td>
                <td className="px-3 py-1.5 text-muted-foreground">
                  {formatBirthDeathSummary(p)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {persons.length > 20 && (
        <p className="text-[11px] text-muted-foreground">
          Hiển thị 20 / {persons.length} thành viên đầu tiên.
        </p>
      )}
    </div>
  );
}

function DataPageContent() {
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

  const { data: persons = [] } = useLineagePersonsAll(selectedLineageId);
  const { data: relationships = [] } = useLineageRelationshipsAll(selectedLineageId);
  const importMutation = useImportLineageData(selectedLineageId);

  const [importMode, setImportMode] = useState<DataImportMode>('merge');

  // CSV state
  const [csvText, setCsvText] = useState('');
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);

  // GEDCOM state
  const [gedcomText, setGedcomText] = useState('');
  const [gedcomFileName, setGedcomFileName] = useState<string | null>(null);
  const gedcomFileRef = useRef<HTMLInputElement>(null);

  // JSON state
  const [jsonText, setJsonText] = useState('');
  const [jsonFileName, setJsonFileName] = useState<string | null>(null);
  const jsonFileRef = useRef<HTMLInputElement>(null);

  const csvPreview = useMemo(() => {
    if (!csvText.trim()) return null;
    try {
      return previewCsvClient(csvText);
    } catch {
      return null;
    }
  }, [csvText]);

  const gedcomPreview = useMemo(() => {
    if (!gedcomText.trim()) return null;
    try {
      return previewGedcomClient(gedcomText);
    } catch {
      return null;
    }
  }, [gedcomText]);

  const jsonPreview = useMemo(() => {
    if (!jsonText.trim()) return null;
    return previewJsonBackupClient(jsonText);
  }, [jsonText]);

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (text: string) => void,
    fileNameSetter: (name: string | null) => void,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setter(text);
    fileNameSetter(file.name);
    e.target.value = '';
  }

  async function handleConfirmCsvImport() {
    if (!selectedLineageId || !csvText.trim()) return;
    try {
      const res = await importMutation.mutateAsync({
        format: 'csv',
        content: csvText,
        mode: importMode,
      });
      if (res.success === false) {
        toast.error(res.errors?.join(', ') || 'Nhập CSV thất bại');
        return;
      }
      const warnCount = res.data?.warnings?.length ?? 0;
      toast.success(
        `Đã nhập CSV: ${res.data?.persons_created ?? 0} thành viên, ${res.data?.relationships_created ?? 0} quan hệ${warnCount > 0 ? ` (${warnCount} lưu ý)` : ''}`,
      );
      setCsvText('');
      setCsvFileName(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi khi nhập CSV');
    }
  }

  async function handleConfirmGedcomImport() {
    if (!selectedLineageId || !gedcomText.trim()) return;
    try {
      const res = await importMutation.mutateAsync({
        format: 'gedcom',
        content: gedcomText,
        mode: importMode,
      });
      if (res.success === false) {
        toast.error(res.errors?.join(', ') || 'Nhập GEDCOM thất bại');
        return;
      }
      toast.success(
        `Đã nhập GEDCOM: ${res.data?.persons_created ?? 0} thành viên, ${res.data?.relationships_created ?? 0} quan hệ`,
      );
      setGedcomText('');
      setGedcomFileName(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi khi nhập GEDCOM');
    }
  }

  async function handleConfirmJsonImport() {
    if (!selectedLineageId || !jsonText.trim() || !jsonPreview?.valid) return;
    try {
      const parsedObj = JSON.parse(jsonText);
      const res = await importMutation.mutateAsync({
        format: 'json',
        content: parsedObj,
        mode: importMode,
      });
      if (res.success === false) {
        toast.error(res.errors?.join(', ') || 'Nhập JSON thất bại');
        return;
      }
      toast.success(
        `Đã nhập JSON: ${res.data?.persons_created ?? 0} thành viên, ${res.data?.relationships_created ?? 0} quan hệ`,
      );
      setJsonText('');
      setJsonFileName(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Nội dung JSON không hợp lệ');
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Xuất / Nhập &amp; Sao lưu dữ liệu</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Nhập nhanh từ Excel CSV tiếng Việt, trao đổi chuẩn GEDCOM 5.5.1 hoặc sao lưu / khôi phục toàn bộ gia phả bằng JSON.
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
        </div>
      </div>

      {selectedLineageId > 0 && selectedLineage ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-foreground">{selectedLineage.name}</span>
              <Badge variant="secondary">{persons.length} thành viên</Badge>
              <Badge variant="outline">{relationships.length} quan hệ</Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Chế độ nhập:</span>
              <Select
                value={importMode}
                onValueChange={(v) => setImportMode(v as DataImportMode)}
              >
                <SelectTrigger className="h-7 w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="merge">Gộp thêm (An toàn)</SelectItem>
                  <SelectItem value="replace">Thay thế toàn bộ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Tabs defaultValue="csv" className="space-y-4">
            <TabsList className="flex flex-wrap h-auto gap-1">
              <TabsTrigger value="csv" className="gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Excel CSV tiếng Việt
              </TabsTrigger>
              <TabsTrigger value="gedcom" className="gap-1.5">
                <FileText className="h-3.5 w-3.5 text-amber-600" />
                GEDCOM 5.5.1 (.ged)
              </TabsTrigger>
              <TabsTrigger value="json" className="gap-1.5">
                <FileJson className="h-3.5 w-3.5 text-primary" />
                JSON Sao lưu / Khôi phục
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Vietnamese Excel CSV */}
            <TabsContent value="csv" className="space-y-4">
              <Card className="border-emerald-200/80 dark:border-emerald-900/60">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                        Xuất &amp; File mẫu Excel CSV tiếng Việt (UTF-8 BOM)
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Mở trực tiếp bằng Microsoft Excel hoặc Google Sheets không lỗi font tiếng Việt. Hỗ trợ ngày sinh/mất Âm &amp; Dương lịch, Mã Cha/Mẹ/Vợ Chồng.
                      </CardDescription>
                    </div>
                    <Badge
                      variant="secondary"
                      className="bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                    >
                      Khuyên dùng
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2.5">
                  <Button
                    size="sm"
                    variant="default"
                    className="gap-1.5"
                    onClick={() => {
                      downloadVietnameseCsvTemplate();
                      toast.success('Đã tải file mẫu Excel CSV tiếng Việt');
                    }}
                  >
                    <Download className="h-4 w-4" />
                    Tải file mẫu CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => {
                      downloadLineageCsv(selectedLineage, persons, relationships);
                      toast.success(`Đã xuất ${persons.length} thành viên ra file CSV`);
                    }}
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                    Xuất gia phả hiện tại ra CSV ({persons.length} người)
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Upload className="h-4 w-4 text-primary" />
                    Nhập danh sách thành viên từ CSV
                  </CardTitle>
                  <CardDescription>
                    Chọn file <code>.csv</code> từ máy hoặc dán nội dung bảng CSV vào ô dưới để xem trước tức thì trước khi nhập.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <input
                    ref={csvFileRef}
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, setCsvText, setCsvFileName)}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => csvFileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Chọn file .csv từ máy...
                    </Button>
                    {csvFileName && (
                      <Badge variant="secondary" className="text-xs">
                        {csvFileName}
                      </Badge>
                    )}
                    {csvText && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => {
                          setCsvText('');
                          setCsvFileName(null);
                        }}
                      >
                        Xóa nội dung
                      </Button>
                    )}
                  </div>

                  <Textarea
                    rows={6}
                    className="font-mono text-xs"
                    placeholder="Mã,Họ,Tên đệm,Tên,Giới tính,Đời,Ngày sinh (Dương),Ngày sinh (Âm),Còn sống,Ngày mất (Âm),Ngày mất (Dương),Mã Cha,Mã Mẹ,Mã Vợ/Chồng..."
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                  />

                  {csvPreview && (
                    <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Xem trước dữ liệu CSV
                        </p>
                        <div className="flex gap-2">
                          <Badge variant="secondary">
                            {csvPreview.persons.length} thành viên
                          </Badge>
                          <Badge variant="outline">
                            {csvPreview.relationships.length} quan hệ
                          </Badge>
                        </div>
                      </div>

                      {csvPreview.warnings.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Lưu ý khi đọc file ({csvPreview.warnings.length})
                          </p>
                          <ul className="list-disc space-y-0.5 pl-4">
                            {csvPreview.warnings.slice(0, 10).map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <SamplePersonsTable persons={csvPreview.persons} />
                    </div>
                  )}

                  <Button
                    onClick={handleConfirmCsvImport}
                    disabled={
                      importMutation.isPending ||
                      !csvPreview ||
                      csvPreview.persons.length === 0
                    }
                    className="gap-1.5"
                  >
                    <Upload className="h-4 w-4" />
                    {importMutation.isPending
                      ? 'Đang nhập dữ liệu...'
                      : `Xác nhận nhập CSV (${csvPreview?.persons.length ?? 0} thành viên)`}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 2: GEDCOM 5.5.1 */}
            <TabsContent value="gedcom" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileText className="h-4 w-4 text-amber-600" />
                    Xuất chuẩn quốc tế GEDCOM 5.5.1 (.ged)
                  </CardTitle>
                  <CardDescription>
                    Tương thích Ancestry, FamilySearch, MyHeritage, Gramps và giữ nguyên ghi chú ngày Âm lịch.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => {
                      downloadLineageGedcom(selectedLineage, persons, relationships);
                      toast.success('Đã xuất file GEDCOM 5.5.1 (.ged)');
                    }}
                  >
                    <Download className="h-4 w-4 text-amber-600" />
                    Xuất file GEDCOM (.ged) — {persons.length} thành viên
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Upload className="h-4 w-4 text-primary" />
                    Nhập file GEDCOM (.ged / .gedcom)
                  </CardTitle>
                  <CardDescription>
                    Tải lên file GEDCOM 5.5.1 để tự động phân tích thành viên (INDI) và gia đình (FAM).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <input
                    ref={gedcomFileRef}
                    type="file"
                    accept=".ged,.gedcom,.txt"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, setGedcomText, setGedcomFileName)}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => gedcomFileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Chọn file .ged từ máy...
                    </Button>
                    {gedcomFileName && (
                      <Badge variant="secondary" className="text-xs">
                        {gedcomFileName}
                      </Badge>
                    )}
                    {gedcomText && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => {
                          setGedcomText('');
                          setGedcomFileName(null);
                        }}
                      >
                        Xóa nội dung
                      </Button>
                    )}
                  </div>

                  <Textarea
                    rows={6}
                    className="font-mono text-xs"
                    placeholder={'0 HEAD\n1 GEDC\n2 VERS 5.5.1\n0 @I1@ INDI\n1 NAME Nguyễn Văn /Tổ/\n...'}
                    value={gedcomText}
                    onChange={(e) => setGedcomText(e.target.value)}
                  />

                  {gedcomPreview && (
                    <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Xem trước GEDCOM
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary">
                            {gedcomPreview.persons.length} thành viên (INDI)
                          </Badge>
                          <Badge variant="outline">
                            {gedcomPreview.familiesCount} gia đình (FAM)
                          </Badge>
                          <Badge variant="outline">
                            {gedcomPreview.relationships.length} quan hệ
                          </Badge>
                        </div>
                      </div>
                      <SamplePersonsTable persons={gedcomPreview.persons} />
                    </div>
                  )}

                  <Button
                    onClick={handleConfirmGedcomImport}
                    disabled={
                      importMutation.isPending ||
                      !gedcomPreview ||
                      gedcomPreview.persons.length === 0
                    }
                    className="gap-1.5"
                  >
                    <Upload className="h-4 w-4" />
                    {importMutation.isPending
                      ? 'Đang nhập GEDCOM...'
                      : `Xác nhận nhập GEDCOM (${gedcomPreview?.persons.length ?? 0} thành viên)`}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: JSON Backup / Restore */}
            <TabsContent value="json" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileJson className="h-4 w-4 text-primary" />
                    Sao lưu toàn bộ dòng họ dạng JSON
                  </CardTitle>
                  <CardDescription>
                    Lưu trữ đầy đủ thông tin thành viên, ngày Âm/Dương lịch, tọa độ mộ phần, tiểu sử và quan hệ để lưu trữ lâu dài hoặc chuyển máy.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => {
                      downloadLineageJsonBackup(selectedLineage, persons, relationships);
                      toast.success('Đã tải bản sao lưu JSON đầy đủ');
                    }}
                  >
                    <Download className="h-4 w-4 text-primary" />
                    Tải bản sao lưu JSON ({persons.length} thành viên · {relationships.length} quan hệ)
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Upload className="h-4 w-4 text-primary" />
                    Khôi phục / Nhập từ file JSON
                  </CardTitle>
                  <CardDescription>
                    Hỗ trợ cả định dạng JSON của Gia Phả 365 và Lịch Âm 365. Kiểm tra hợp lệ tự động trước khi nhập.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <input
                    ref={jsonFileRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, setJsonText, setJsonFileName)}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => jsonFileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Chọn file .json từ máy...
                    </Button>
                    {jsonFileName && (
                      <Badge variant="secondary" className="text-xs">
                        {jsonFileName}
                      </Badge>
                    )}
                    {jsonText && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => {
                          setJsonText('');
                          setJsonFileName(null);
                        }}
                      >
                        Xóa nội dung
                      </Button>
                    )}
                  </div>

                  <Textarea
                    rows={6}
                    className="font-mono text-xs"
                    placeholder='{"format_version":"2.0","persons":[...],"relationships":[...]}'
                    value={jsonText}
                    onChange={(e) => setJsonText(e.target.value)}
                  />

                  {jsonPreview && (
                    <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                      {jsonPreview.valid && jsonPreview.payload ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" />
                              File JSON hợp lệ
                              {jsonPreview.payload.lineage?.name
                                ? ` · ${jsonPreview.payload.lineage.name}`
                                : ''}
                            </p>
                            <div className="flex gap-2">
                              <Badge variant="secondary">
                                {jsonPreview.payload.persons.length} thành viên
                              </Badge>
                              <Badge variant="outline">
                                {jsonPreview.payload.relationships.length} quan hệ
                              </Badge>
                            </div>
                          </div>

                          {jsonPreview.warnings.length > 0 && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                              <p className="mb-1 flex items-center gap-1.5 font-semibold">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Cảnh báo ({jsonPreview.warnings.length})
                              </p>
                              <ul className="list-disc space-y-0.5 pl-4">
                                {jsonPreview.warnings.slice(0, 8).map((w, i) => (
                                  <li key={i}>{w}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <SamplePersonsTable persons={jsonPreview.payload.persons} />
                        </>
                      ) : (
                        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <XCircle className="h-4 w-4" />
                            File JSON không hợp lệ
                          </p>
                          <ul className="list-disc space-y-0.5 pl-4">
                            {jsonPreview.errors.map((err, i) => (
                              <li key={i}>{err}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  <Button
                    onClick={handleConfirmJsonImport}
                    disabled={
                      importMutation.isPending ||
                      !jsonPreview?.valid ||
                      !jsonPreview.payload ||
                      jsonPreview.payload.persons.length === 0
                    }
                    className="gap-1.5"
                  >
                    <Upload className="h-4 w-4" />
                    {importMutation.isPending
                      ? 'Đang nhập JSON...'
                      : `Xác nhận nhập JSON (${jsonPreview?.payload?.persons.length ?? 0} thành viên)`}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
          <p className="text-sm">
            {lineagesLoading
              ? 'Đang tải danh sách dòng họ...'
              : 'Chưa có dòng họ nào. Vui lòng tạo dòng họ trước để xuất/nhập dữ liệu.'}
          </p>
          {!lineagesLoading && (
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href="/lineage/new">Tạo dòng họ mới</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function DataPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <DataPageContent />
    </Suspense>
  );
}
