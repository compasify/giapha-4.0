'use client';

import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useLineageHealth,
  useRecalculateGenerations,
  type LineageHealthIssue,
} from '@/hooks/use-health';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';

interface DataHealthDialogProps {
  lineageId: number;
  onFocusPerson?: (personId: string) => void;
  triggerMode?: 'icon' | 'button';
}

function severityIcon(severity: LineageHealthIssue['severity']) {
  switch (severity) {
    case 'error':
      return <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />;
    case 'warning':
      return (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      );
    default:
      return <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />;
  }
}

function severityStyle(severity: LineageHealthIssue['severity']) {
  switch (severity) {
    case 'error':
      return 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30';
    case 'warning':
      return 'border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30';
    default:
      return 'border-sky-200 bg-sky-50 dark:border-sky-900/60 dark:bg-sky-950/30';
  }
}

export function DataHealthDialog({
  lineageId,
  onFocusPerson,
  triggerMode = 'icon',
}: DataHealthDialogProps) {
  const [open, setOpen] = useState(false);
  const {
    data: report,
    isLoading,
    isFetching,
    refetch,
  } = useLineageHealth(lineageId, lineageId > 0);
  const recalcMut = useRecalculateGenerations(lineageId);

  const issueCount =
    (report?.summary.error_count ?? 0) + (report?.summary.warning_count ?? 0);
  const hasErrors = (report?.summary.error_count ?? 0) > 0;
  const score = report?.summary.score;
  const needsGenFix =
    (report?.summary.missing_generations_count ?? 0) > 0 ||
    (report?.summary.mismatched_generations_count ?? 0) > 0;

  async function handleRecalculate(onlyMissing: boolean) {
    try {
      const res = await recalcMut.mutateAsync({ only_missing: onlyMissing });
      toast.success(
        `Đã tự động cập nhật số Đời cho ${res.data.updated_count}/${res.data.total_persons} thành viên`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tính lại số đời',
      );
    }
  }

  return (
    <>
      {triggerMode === 'icon' ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="relative h-8 gap-1 px-2 text-xs"
              onClick={() => {
                setOpen(true);
                refetch();
              }}
              aria-label="Kiểm tra dữ liệu dòng họ"
            >
              <ShieldCheck
                className={`h-4 w-4 ${
                  hasErrors
                    ? 'text-red-600'
                    : issueCount > 0
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              />
              {score != null && (
                <span
                  className={`hidden text-[11px] font-semibold tabular-nums sm:inline ${
                    score >= 85
                      ? 'text-emerald-700'
                      : score >= 60
                        ? 'text-amber-700'
                        : 'text-red-700'
                  }`}
                >
                  {score}
                </span>
              )}
              {issueCount > 0 && (
                <span
                  className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
                    hasErrors ? 'bg-red-600' : 'bg-amber-600'
                  }`}
                >
                  {issueCount > 9 ? '9+' : issueCount}
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            Kiểm tra dữ liệu &amp; Tự tính số Đời
            {score != null ? ` · Điểm ${score}/100` : ''}
            {issueCount > 0 ? ` (${issueCount} mục cần xem)` : ''}
          </TooltipContent>
        </Tooltip>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => {
            setOpen(true);
            refetch();
          }}
        >
          <ShieldCheck className="h-4 w-4 text-primary" />
          Kiểm tra dữ liệu
          {score != null && (
            <Badge
              variant="secondary"
              className={`ml-0.5 h-5 px-1.5 text-[10px] tabular-nums ${
                hasErrors
                  ? 'bg-red-100 text-red-700'
                  : issueCount > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {score}/100
            </Badge>
          )}
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="z-[70] max-h-[85vh] overflow-y-auto bg-[#fcfaf5] sm:max-w-xl dark:bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Kiểm tra chất lượng dữ liệu gia phả
            </DialogTitle>
            <DialogDescription>
              Tự động rà soát số Đời, ngày sinh/mất bất hợp lý, trùng tên và
              thành viên chưa nối quan hệ.
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : report ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 p-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl text-base font-bold tabular-nums ${
                      report.summary.score >= 85
                        ? 'bg-emerald-100 text-emerald-800'
                        : report.summary.score >= 60
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {report.summary.score}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Điểm chuẩn hóa dữ liệu ({report.summary.persons_count}{' '}
                      thành viên)
                    </p>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="text-red-700">
                        {report.summary.error_count} lỗi
                      </span>
                      <span>·</span>
                      <span className="text-amber-700">
                        {report.summary.warning_count} cảnh báo
                      </span>
                      <span>·</span>
                      <span className="text-sky-700">
                        {report.summary.info_count} gợi ý
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="h-8 gap-1.5 text-xs"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                  />
                  Quét lại
                </Button>
              </div>

              {needsGenFix && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      Tự động chuẩn hóa số Đời theo cấu trúc cây
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {report.summary.missing_generations_count > 0
                        ? `${report.summary.missing_generations_count} người chưa có số Đời`
                        : `${report.summary.mismatched_generations_count} người lệch số Đời so với quan hệ cha – con`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {report.summary.missing_generations_count > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={recalcMut.isPending}
                        onClick={() => handleRecalculate(true)}
                        className="h-8 text-xs"
                      >
                        Điền người thiếu
                      </Button>
                    )}
                    <Button
                      size="sm"
                      disabled={recalcMut.isPending}
                      onClick={() => handleRecalculate(false)}
                      className="h-8 text-xs"
                    >
                      {recalcMut.isPending
                        ? 'Đang tính...'
                        : 'Tính lại toàn bộ số Đời'}
                    </Button>
                  </div>
                </div>
              )}

              {report.issues.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50/50 py-6 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  <p className="mt-2 text-sm font-semibold text-emerald-900">
                    Dữ liệu dòng họ rất sạch sẽ!
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800/80">
                    Không phát hiện lỗi ngày tháng, vòng lặp huyết thống hay
                    thiếu số Đời.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {report.issues.map((issue, idx) => (
                    <li
                      key={`${issue.code}-${idx}`}
                      className={`rounded-xl border p-3 ${severityStyle(issue.severity)}`}
                    >
                      <div className="flex items-start gap-2.5">
                        {severityIcon(issue.severity)}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">
                            {issue.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {issue.detail}
                          </p>
                          {onFocusPerson && issue.person_ids.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {issue.person_ids.slice(0, 4).map((pid) => (
                                <Button
                                  key={pid}
                                  size="sm"
                                  variant="secondary"
                                  className="h-6 px-2 text-[11px]"
                                  onClick={() => {
                                    onFocusPerson(String(pid));
                                    setOpen(false);
                                  }}
                                >
                                  Đi tới hồ sơ #{pid}
                                </Button>
                              ))}
                              {issue.person_ids.length > 4 && (
                                <span className="self-center text-[11px] text-muted-foreground">
                                  +{issue.person_ids.length - 4} người khác
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Không thể tải báo cáo kiểm tra dữ liệu.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
