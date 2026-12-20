'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin } from 'lucide-react';
import { Input, Textarea } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { FormActions, FormError } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createClientAction, updateClientAction } from '@/features/clients/actions';
import { clientSchema, type ClientFormInput, type ClientFormValues } from '@/lib/validations/schemas';
import type { ClientRow } from '@/types/db';

export function ClientForm({
  requireContact,
  client,
  inDialog,
  onDone,
  onCancel,
}: {
  requireContact: boolean;
  client?: ClientRow;
  inDialog?: boolean;
  onDone?: (id: string) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [requestId, setRequestId] = React.useState(() => crypto.randomUUID());
  const schema = React.useMemo(() => clientSchema({ requireContact }), [requireContact]);
  const form = useForm<ClientFormInput, unknown, ClientFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: client?.name ?? '',
      mapsUrl: client?.maps_url ?? '',
      manualLocation: client?.manual_location ?? '',
      contactNumber: client?.contact_number ?? '',
      requestId,
    },
  });
  const { errors, isSubmitting } = form.formState;

  const { submit, formError } = useActionForm<ClientFormInput, { id: string }>(
    form,
    (values) => (client ? updateClientAction(values, { id: client.id, version: client.row_version }) : createClientAction({ ...values, requestId })),
    {
      onSuccess: (res) => {
        if (!client) setRequestId(crypto.randomUUID());
        const id = res.data?.id ?? client?.id ?? '';
        if (onDone) onDone(id);
        else router.push(`/dashboard/clients/${id}`);
      },
    },
  );

  const Wrapper = inDialog ? DialogBody : 'div';
  return (
    <form onSubmit={submit} noValidate aria-label={client ? 'Edit client' : 'Add client'} className={inDialog ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col gap-5'}>
      <Wrapper className={inDialog ? undefined : 'flex flex-col gap-4'}>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <FormField name="name" label="Client name" required error={errors.name?.message}>
            {(p) => <Input autoComplete="off" placeholder="e.g. Asha Menon" {...p} {...form.register('name')} />}
          </FormField>
          <FormField name="contactNumber" label="Contact number" required={requireContact} error={errors.contactNumber?.message} hint="Include the country code, e.g. +91 98765 43210">
            {(p) => <Input type="tel" inputMode="tel" autoComplete="off" placeholder="+91 98765 43210" {...p} {...form.register('contactNumber')} />}
          </FormField>
          <FormField name="mapsUrl" label="Google Maps link" error={errors.mapsUrl?.message} hint="In Google Maps choose Share → Copy link, then paste it here.">
            {(p) => <Input type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://maps.app.goo.gl/…" {...p} {...form.register('mapsUrl')} />}
          </FormField>
          <FormField name="manualLocation" label="Location / address" error={errors.manualLocation?.message} hint="Optional. Type the address yourself — it works with or without a map link.">
            {(p) => (
              <div className="relative">
                <MapPin aria-hidden className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
                <Textarea rows={2} className="pl-10" placeholder="Flat, street, area, city" {...p} {...form.register('manualLocation')} />
              </div>
            )}
          </FormField>
        </div>
      </Wrapper>
      <FormActions submitLabel={client ? 'Save changes' : 'Add client'} busy={isSubmitting} inDialog={inDialog} onCancel={onCancel ?? (() => router.back())} />
    </form>
  );
}
