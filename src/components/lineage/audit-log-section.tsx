'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, History, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuditLogs, useRollbackAuditLog } from '@/hooks/use-audit-logs';
import type { AuditAction, LineageAuditLog } from '@/types/portal';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const ACTION_BADGES: Record<AuditAction, { label: string; cls: string }> = {
  create: { label: 'Thêm mới', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  update: { label: 'Cập nhật', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  delete: { label: 'Xóa', cls: 'bg-red-100 text-red-800 border-red-200' },
  rollback: { label: 'Khôi phục', cls: 'bg-purple-100 text-purple-900 border-purple-200' },
};

function getDiffEntries(log: LineageAuditLog): Array<{
  key: string;
  before: unknown;
  after: unknown;
}> {
  const before = log.before_snapshot ?? {};
  const after = log.after_snapshot ?? {};
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));

  return keys
    .filter((k) => k !== 'updated_at' && k !== 'created_at')
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((key) => ({ key, before: before[key], after: after[key] }));
}

function formatSnapshotVal(val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Có' : 'Không';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function AuditLogSection({ lineageId }: { lineageId: number }) {
  const { data, isLoading } = useAuditLogs(lineageId);
  const rollbackMut = useRollbackAuditLog(lineageId);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<LineageAuditLog | null>(null);

  async function confirmRollback() {
    if (!rollbackTarget) return;
    try {
      const res = await rollbackMut.mutateAsync(rollbackTarget.id);
      toast.success(`Đã khôi phục hồ sơ: ${res.data.person_name}`);
      setRollbackTarget(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không thể khôi phục');
    }
  }

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4.5 w-4.5 text-primary" />
            Lịch sử chỉnh sửa &amp; Khôi phục (Audit Log)
          </CardTitle>
          <CardDescription>
            Mọi thay đổi thêm, sửa, xóa thành viên đều được lưu bản chụp (snapshot). Bạn có thể xem
            chi tiết thay đổi và hoàn tác 1 chạm nếu có nhầm lẫn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Đang tải lịch sử...</p>
          ) : !data?.audit_logs.length ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Chưa có lịch sử chỉnh sửa nào được ghi nhận cho dòng họ này.
            </div>
          ) : (
            <ul className="divide-y">
              {data.audit_logs.map((log) => {
                const badge = ACTION_BADGES[log.action] || ACTION_BADGES.update;
                const diffEntries = getDiffEntries(log);
                const isExpanded = expandedId === log.id;
                const actor = log.actor_name || log.user_name || 'Người dùng cục bộ';

                return (
                  <li key={log.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={`text-[10px] ${badge.cls}`}>
                            {badge.label}
                          </Badge>
                          <span className="text-sm font-medium text-foreground">
                            {log.summary || `${log.entity_type} #${log.entity_id}`}
                          </span>
                          {log.rolled_back_at && (
                            <Badge variant="secondary" className="text-[10px]">
                              Đã hoàn tác
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Thực hiện bởi <strong>{actor}</strong> ·{' '}
                          {new Date(log.created_at).toLocaleString('vi-VN')}
                          {diffEntries.length > 0 && (
                            <span>
                              {' '}
                              · Trường thay đổi:{' '}
                              {diffEntries
                                .slice(0, 5)
                                .map((d) => d.key)
                                .join(', ')}
                              {diffEntries.length > 5 ? ` (+${diffEntries.length - 5})` : ''}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {(log.before_snapshot || log.after_snapshot) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          >
                            {isExpanded ? (
                              <>
                                Ẩn chi tiết <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                Chi tiết <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </Button>
                        )}
                        {data.can_rollback && log.rollbackable && !log.rolled_back_at && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1.5 text-xs"
                            disabled={rollbackMut.isPending}
                            onClick={() => setRollbackTarget(log)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Khôi phục
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                        {diffEntries.length > 0 ? (
                          <div className="space-y-1.5">
                            <p className="font-semibold text-muted-foreground">
                              So sánh thay đổi (Trước → Sau)
                            </p>
                            <div className="divide-y rounded-md border bg-background">
                              {diffEntries.map((d) => (
                                <div
                                  key={d.key}
                                  className="grid grid-cols-1 gap-1 px-2.5 py-1.5 sm:grid-cols-12 sm:gap-2"
                                >
                                  <span className="font-mono font-medium text-muted-foreground sm:col-span-3">
                                    {d.key}
                                  </span>
                                  <span className="truncate text-rose-700 line-through sm:col-span-4">
                                    {formatSnapshotVal(d.before)}
                                  </span>
                                  <span className="truncate font-medium text-emerald-700 sm:col-span-5">
                                    {formatSnapshotVal(d.after)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <pre className="max-h-56 overflow-auto rounded-md bg-background p-2 font-mono text-[11px] text-muted-foreground">
                            {JSON.stringify(
                              {
                                before: log.before_snapshot,
                                after: log.after_snapshot,
                              },
                              null,
                              2,
                            )}
                          </pre>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(o) => !o && setRollbackTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Khôi phục dữ liệu về bản trước?</AlertDialogTitle>
            <AlertDialogDescription>
              Dữ liệu sẽ được hoàn tác về trạng thái trước thay đổi{' '}
              <strong>
                “{rollbackTarget?.summary || `${rollbackTarget?.entity_type} #${rollbackTarget?.entity_id}`}”
              </strong>
              . Hệ thống sẽ ghi nhận thêm một bản ghi khôi phục mới vào lịch sử.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRollback} disabled={rollbackMut.isPending}>
              {rollbackMut.isPending ? 'Đang khôi phục...' : 'Khôi phục ngay'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
