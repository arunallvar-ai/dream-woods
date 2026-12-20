import type { GstRateRow } from '@/types/db';

export const GST_RATES: GstRateRow[] = [
  { id: 'r5', workspace_id: 'w', label: '5%', rate_bps: 500, is_active: true, is_default: false, row_version: 1 },
  { id: 'r12', workspace_id: 'w', label: '12%', rate_bps: 1200, is_active: true, is_default: false, row_version: 1 },
  { id: 'r18', workspace_id: 'w', label: '18%', rate_bps: 1800, is_active: true, is_default: true, row_version: 1 },
  { id: 'r28', workspace_id: 'w', label: '28%', rate_bps: 2800, is_active: false, is_default: false, row_version: 1 },
];

export const CLIENTS = [
  { id: '00000000-0000-4000-8000-000000000001', name: 'Anil Menon' },
  { id: '00000000-0000-4000-8000-000000000002', name: 'Reena Thomas' },
];
export const PROJECTS = [
  { project_id: '00000000-0000-4000-8000-000000000011', project_name: '3BHK Interiors', client_id: '00000000-0000-4000-8000-000000000001', client_name: 'Anil Menon' },
  { project_id: '00000000-0000-4000-8000-000000000012', project_name: 'Villa', client_id: '00000000-0000-4000-8000-000000000002', client_name: 'Reena Thomas' },
  { project_id: '00000000-0000-4000-8000-000000000013', project_name: 'Office fit-out', client_id: '00000000-0000-4000-8000-000000000001', client_name: 'Anil Menon' },
];
export const VENDORS = [{ id: '00000000-0000-4000-8000-000000000021', name: 'Sree Electricals', category: 'Electrician' }];

import * as React from 'react';
import { render } from '@testing-library/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

/** Forms are normally shown inside a dialog; render them in one so Radix context (DialogClose) exists. */
export function renderInDialog(ui: React.ReactElement) {
  return render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Test dialog</DialogTitle>
        <DialogDescription>Test</DialogDescription>
        {ui}
      </DialogContent>
    </Dialog>,
  );
}
