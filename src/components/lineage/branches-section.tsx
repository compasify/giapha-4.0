'use client';

import { useMemo, useState } from 'react';
import { GitBranch, Pencil, Plus, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import {
  useBranches,
  useCreateBranch,
  useDeleteBranch,
  useUpdateBranch,
} from '@/hooks/use-branches';
import { usePersons } from '@/hooks/use-persons';
import type { Branch } from '@/types/lineage';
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
import { Textarea } from '@/components/ui/textarea';

interface BranchesSectionProps {
  lineageId: number;
}

export function BranchesSection({ lineageId }: BranchesSectionProps) {
  const { data: branches, isLoading } = useBranches(lineageId);
  const { data: personsRes } = usePersons(lineageId, { per_page: 500 });
  const createMut = useCreateBranch(lineageId);
  const updateMut = useUpdateBranch(lineageId);
  const deleteMut = useDeleteBranch(lineageId);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [founderPersonId, setFounderPersonId] = useState<string>('none');
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);

  const persons = useMemo(() => personsRes?.data ?? [], [personsRes?.data]);
  const personNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of persons) {
      map.set(p.id, p.full_name);
    }
    return map;
  }, [persons]);

  function openCreate() {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setFounderPersonId('none');
    setModalOpen(true);
  }

  function openEdit(branch: Branch) {
    setEditing(branch);
    setName(branch.name);
    setCode(branch.code ?? '');
    setDescription(branch.description ?? '');
    setFounderPersonId(branch.founder_person_id != null ? String(branch.founder_person_id) : 'none');
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên Chi / Nhánh');
      return;
    }

    const payload = {
      name: name.trim(),
      code: code.trim() || null,
      description: description.trim() || null,
      founder_person_id: founderPersonId !== 'none' ? parseInt(founderPersonId, 10) : null,
    };

    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload });
        toast.success('Đã cập nhật thông tin Chi / Nhánh');
      } else {
        await createMut.mutateAsync(payload);
        toast.success('Đã thêm Chi / Nhánh mới');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu Chi / Nhánh');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      toast.success('Đã xóa Chi / Nhánh');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa Chi / Nhánh');
    }
  }

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <GitBranch className="h-4.5 w-4.5 text-primary" />
                Quản lý Chi / Nhánh ({branches?.length ?? 0})
              </CardTitle>
              <CardDescription className="mt-1">
                Phân chia dòng họ thành các Chi, Phái, Nhánh để dễ quản lý thành viên và sắp xếp
                lịch Cầu Đương.
              </CardDescription>
            </div>
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Thêm Chi / Nhánh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Đang tải danh sách chi nhánh...</p>
          ) : !branches?.length ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Chưa có Chi / Nhánh nào. Bấm &ldquo;Thêm Chi / Nhánh&rdquo; để khởi tạo.
            </div>
          ) : (
            <ul className="divide-y">
              {branches.map((branch) => {
                const founderName =
                  branch.founder_person_id != null
                    ? personNameById.get(branch.founder_person_id)
                    : null;

                return (
                  <li
                    key={branch.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{branch.name}</span>
                        {branch.code && (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {branch.code}
                          </Badge>
                        )}
                        {branch.persons_count != null && (
                          <Badge variant="secondary" className="text-[10px]">
                            {branch.persons_count} thành viên
                          </Badge>
                        )}
                      </div>
                      {branch.description && (
                        <p className="text-xs text-muted-foreground">{branch.description}</p>
                      )}
                      {founderName && (
                        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <User className="h-3 w-3" />
                          Thủy tổ chi: <strong className="text-foreground">{founderName}</strong>
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => openEdit(branch)}
                        title="Chỉnh sửa"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(branch)}
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Chỉnh sửa Chi / Nhánh' : 'Thêm Chi / Nhánh mới'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="branch-name" className="text-xs">
                  Tên Chi / Nhánh *
                </Label>
                <Input
                  id="branch-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Chi Giáp (Trưởng)"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="branch-code" className="text-xs">
                  Mã chi
                </Label>
                <Input
                  id="branch-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="CHI-1"
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Người sáng lập / Trưởng chi đời đầu</Label>
              <Select value={founderPersonId} onValueChange={setFounderPersonId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Chọn thành viên (tùy chọn)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chưa chọn</SelectItem>
                  {persons.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.full_name}
                      {p.generation_number ? ` (Đời ${p.generation_number})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="branch-desc" className="text-xs">
                Mô tả / Ghi chú
              </Label>
              <Textarea
                id="branch-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ghi chú về khu vực sinh sống, lịch sử tách chi..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {createMut.isPending || updateMut.isPending
                  ? 'Đang lưu...'
                  : editing
                    ? 'Lưu thay đổi'
                    : 'Thêm mới'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa Chi / Nhánh?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc muốn xóa <strong>{deleteTarget?.name}</strong>? Các thành viên thuộc chi
              này vẫn được giữ nguyên trong gia phả (chỉ bỏ liên kết chi).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMut.isPending ? 'Đang xóa...' : 'Xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
