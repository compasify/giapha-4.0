'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { LineageForm } from '@/components/lineage/lineage-form';
import { PrivacySettingsSection } from '@/components/lineage/privacy-settings-section';
import { AncestralHallSection } from '@/components/lineage/ancestral-hall-section';
import { BranchesSection } from '@/components/lineage/branches-section';
import { AuditLogSection } from '@/components/lineage/audit-log-section';
import { useLineage, useUpdateLineage, useDeleteLineage } from '@/hooks/use-lineages';

export default function LineageSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const lineageId = parseInt(id, 10);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: lineage, isLoading } = useLineage(lineageId);
  const updateMutation = useUpdateLineage();
  const deleteMutation = useDeleteLineage();

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(lineageId);
      toast.success('Đã xóa gia phả');
      router.push('/lineage');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa gia phả');
    }
    setDeleteOpen(false);
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!lineage) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>Không tìm thấy gia phả.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Cài đặt gia phả</h1>
          <p className="text-sm text-muted-foreground">{lineage.name}</p>
        </div>
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href={`/lineage/${lineageId}`}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại cây gia phả
          </Link>
        </Button>
      </div>

      <section className="space-y-4 rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Thông tin chung</h2>
        <LineageForm lineage={lineage} onSuccess={() => router.refresh()} />
      </section>

      <AncestralHallSection lineage={lineage} />

      <BranchesSection lineageId={lineageId} />

      <PrivacySettingsSection
        lineageId={lineageId}
        currentLevel={lineage.privacy_level}
        onUpdate={async (level) => {
          await updateMutation.mutateAsync({ id: lineageId, payload: { privacy_level: level } });
        }}
      />

      <AuditLogSection lineageId={lineageId} />

      <section className="space-y-4 rounded-lg border border-destructive/30 p-6">
        <div>
          <h2 className="text-lg font-semibold text-destructive">Khu vực nguy hiểm</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Những thao tác này không thể hoàn tác. Hãy cẩn thận.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Xóa gia phả này</p>
            <p className="text-xs text-muted-foreground">
              Toàn bộ dữ liệu thành viên, sự kiện, quỹ họ và tư liệu sẽ bị xóa vĩnh viễn.
            </p>
          </div>

          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="mr-2 h-4 w-4" />
                Xóa gia phả
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Xác nhận xóa gia phả</DialogTitle>
                <DialogDescription>
                  Bạn có chắc muốn xóa <strong>{lineage.name}</strong>? Thao tác này không thể hoàn
                  tác và toàn bộ dữ liệu sẽ bị mất.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                  Hủy
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>
    </div>
  );
}
