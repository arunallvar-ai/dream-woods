'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input, Select, Textarea } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { FormActions, FormError } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createVendorAction, updateVendorAction } from '@/features/vendors/actions';
import { VENDOR_CATEGORIES, vendorSchema, type VendorFormInput, type VendorFormValues } from '@/lib/validations/schemas';
import type { VendorRow } from '@/types/db';

export function VendorForm({ vendor, onDone }: { vendor?: VendorRow; onDone: () => void }) {
  const schema = React.useMemo(() => vendorSchema(), []);
  const form = useForm<VendorFormInput, unknown, VendorFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: vendor?.name ?? '',
      contactNumber: vendor?.contact_number ?? '',
      category: (vendor?.category as VendorFormInput['category']) ?? 'Carpenter',
      address: vendor?.address ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;
  const { submit, formError } = useActionForm<VendorFormInput, { id: string }>(
    form,
    (values) => (vendor ? updateVendorAction(values, { id: vendor.id, version: vendor.row_version }) : createVendorAction(values)),
    { onSuccess: () => onDone() },
  );
  return (
    <form onSubmit={submit} noValidate aria-label={vendor ? 'Edit vendor' : 'Add vendor'} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <FormField name="name" label="Name" required error={errors.name?.message}>
            {(p) => <Input autoComplete="off" placeholder="e.g. Ravi Carpentry Works" {...p} {...form.register('name')} />}
          </FormField>
          <FormField name="category" label="Category" required error={errors.category?.message}>
            {(p) => (
              <Select {...p} {...form.register('category')}>
                {VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField name="contactNumber" label="Contact number" error={errors.contactNumber?.message} hint="Include the country code, e.g. +91 98470 12345">
            {(p) => <Input type="tel" inputMode="tel" autoComplete="off" {...p} {...form.register('contactNumber')} />}
          </FormField>
          <FormField name="address" label="Address" error={errors.address?.message}>
            {(p) => <Textarea rows={2} {...p} {...form.register('address')} />}
          </FormField>
        </div>
      </DialogBody>
      <FormActions submitLabel={vendor ? 'Save changes' : 'Add vendor'} busy={isSubmitting} inDialog />
    </form>
  );
}
