'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PersonForm, type ExtendedPersonFormValues } from '@/components/person/person-form';
import { parseFlexibleDateForApi } from '@/lib/utils/flexible-date-utils';
import type { Person } from '@/types/person';

function PersonNewContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const lineageId = parseInt(searchParams.get('lineage_id') ?? '0', 10);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(values: ExtendedPersonFormValues) {
    setIsSubmitting(true);
    try {
      const birthDatePayload = parseFlexibleDateForApi(values.birth_date, 'birth');
      const deathDatePayload = values.is_deceased
        ? parseFlexibleDateForApi(values.death_date, 'death')
        : null;

      const res = await fetch(`/api/proxy/lineages/${lineageId}/persons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          person: {
            ho: values.ho,
            ten_dem: values.ten_dem || null,
            ten: values.ten,
            gender: values.gender,
            branch_id: values.branch_id ? parseInt(values.branch_id, 10) : null,
            generation_number: values.generation_number
              ? parseInt(values.generation_number, 10)
              : null,
            ten_thuong_goi: values.ten_thuong_goi || null,
            ten_huy: values.ten_huy || null,
            ten_thuy: values.ten_thuy || null,
            ten_hieu: values.ten_hieu || null,
            han_nom_name: values.han_nom_name || null,
            is_alive: !values.is_deceased,
            birth_place: values.birth_place || null,
            death_place: values.is_deceased ? values.death_place || null : null,
            burial_place: values.is_deceased ? values.burial_place || null : null,
            burial_latitude: values.is_deceased ? (values.burial_latitude ?? null) : null,
            burial_longitude: values.is_deceased ? (values.burial_longitude ?? null) : null,
            biography: values.biography || null,
            notes: values.notes || null,
            address: values.address || null,
            phone: values.phone || null,
            email: values.email || null,
            ...(birthDatePayload ? { birth_date_attributes: birthDatePayload } : {}),
            ...(deathDatePayload ? { death_date_attributes: deathDatePayload } : {}),
          },
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Lỗi ${res.status}`);
      }

      const json = (await res.json()) as { data: Person };
      await queryClient.invalidateQueries({ queryKey: ['persons'] });
      await queryClient.invalidateQueries({ queryKey: ['family-tree', lineageId] });
      toast.success('Tạo thành viên thành công');
      router.push(`/person/${json.data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tạo thành viên');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!lineageId) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>Thiếu thông tin dòng họ. Vui lòng quay lại và chọn dòng họ.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Thêm thành viên mới</h1>
      <PersonForm mode="create" onSubmit={handleSubmit} isSubmitting={isSubmitting} />
    </div>
  );
}

export default function PersonNewPage() {
  return (
    <Suspense>
      <PersonNewContent />
    </Suspense>
  );
}
