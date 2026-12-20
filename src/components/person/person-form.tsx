'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import {
  personSchema,
  PersonFormValues,
  defaultPersonFormValues,
} from '@/lib/validations/person-schema';
import { BasicInfoSection } from './form-section-basic';
import { VietnameseNamesSection } from './form-section-viet-names';
import { DatesSection, type BurialLocationState } from './form-section-dates';
import { BiographySection } from './form-section-biography';
import { Person } from '@/types/person';
import { flexibleDateToInput } from '@/lib/utils/flexible-date-utils';

export type ExtendedPersonFormValues = PersonFormValues & {
  burial_place?: string;
  burial_latitude?: number | null;
  burial_longitude?: number | null;
};

interface PersonFormProps {
  mode: 'create' | 'edit';
  initialData?: Person;
  onSubmit: (values: ExtendedPersonFormValues) => Promise<void>;
  isSubmitting: boolean;
}

function personToFormValues(person: Person): PersonFormValues {
  return {
    ho: person.ho ?? '',
    ten_dem: person.ten_dem ?? '',
    ten: person.ten,
    gender: person.gender,
    branch_id: person.branch_id != null ? String(person.branch_id) : '',
    generation_number: person.generation_number != null ? String(person.generation_number) : '',
    ten_thuong_goi: person.ten_thuong_goi ?? '',
    ten_huy: person.ten_huy ?? '',
    ten_thuy: person.ten_thuy ?? '',
    ten_hieu: person.ten_hieu ?? '',
    han_nom_name: person.han_nom_name ?? '',
    is_deceased: !person.is_alive,
    birth_date: flexibleDateToInput(person.birth_date),
    birth_place: person.birth_place ?? '',
    death_date: flexibleDateToInput(person.death_date),
    death_place: person.death_place ?? '',
    biography: person.biography ?? '',
    notes: person.notes ?? '',
    address: person.address ?? '',
    phone: person.phone ?? '',
    email: person.email ?? '',
  };
}

export function PersonForm({ mode, initialData, onSubmit, isSubmitting }: PersonFormProps) {
  const form = useForm<PersonFormValues>({
    resolver: zodResolver(personSchema),
    defaultValues: initialData ? personToFormValues(initialData) : defaultPersonFormValues(),
  });

  const [burial, setBurial] = useState<BurialLocationState>(() => ({
    burial_place: initialData?.burial_place ?? '',
    burial_latitude:
      initialData?.burial_latitude != null ? String(initialData.burial_latitude) : '',
    burial_longitude:
      initialData?.burial_longitude != null ? String(initialData.burial_longitude) : '',
  }));

  function handleBurialChange(patch: Partial<BurialLocationState>) {
    setBurial((prev) => ({ ...prev, ...patch }));
  }

  async function handleFormSubmit(values: PersonFormValues) {
    let lat: number | null = null;
    let lng: number | null = null;

    if (values.is_deceased) {
      if (burial.burial_latitude.trim()) {
        lat = parseFloat(burial.burial_latitude.trim());
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
          toast.error('Vĩ độ (Latitude) phải nằm trong khoảng -90 đến 90');
          return;
        }
      }
      if (burial.burial_longitude.trim()) {
        lng = parseFloat(burial.burial_longitude.trim());
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
          toast.error('Kinh độ (Longitude) phải nằm trong khoảng -180 đến 180');
          return;
        }
      }
    }

    await onSubmit({
      ...values,
      burial_place: values.is_deceased ? burial.burial_place.trim() || undefined : undefined,
      burial_latitude: values.is_deceased ? lat : null,
      burial_longitude: values.is_deceased ? lng : null,
    });
  }

  const submitLabel = isSubmitting
    ? 'Đang lưu...'
    : mode === 'create'
      ? 'Tạo thành viên'
      : 'Lưu thông tin';

  return (
    <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
      <Accordion
        type="multiple"
        defaultValue={['basic', 'viet-names', 'dates', 'biography']}
        className="w-full"
      >
        <BasicInfoSection form={form} />
        <VietnameseNamesSection form={form} />
        <DatesSection form={form} burial={burial} onBurialChange={handleBurialChange} />
        <BiographySection form={form} />
      </Accordion>

      <div className="pt-4">
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
