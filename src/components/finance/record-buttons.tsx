'use client';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/form-dialog';
import { ExpenseForm } from './expense-form';
import { IncomeForm, type ClientOption, type ProjectOptionItem } from './income-form';

export function RecordIncomeButton({ clients, projects, defaults, size = 'default', variant = 'default', label = 'Record income' }: { clients: ClientOption[]; projects: ProjectOptionItem[]; defaults: { clientId: string; projectId: string }; size?: 'default' | 'sm'; variant?: 'default' | 'secondary'; label?: string }) {
  return (
    <FormDialog
      title="Record income"
      description="A payment received from the client."
      trigger={
        <Button size={size} variant={variant} data-testid="record-income">
          <ArrowDownLeft /> {label}
        </Button>
      }
    >
      {(close) => <IncomeForm clients={clients} projects={projects} defaults={defaults} onDone={close} />}
    </FormDialog>
  );
}

export function RecordExpenseButton({ vendors, projects, defaultProjectId, size = 'default', variant = 'secondary', label = 'Record expense' }: { vendors: { id: string; name: string; category: string }[]; projects: ProjectOptionItem[]; defaultProjectId: string; size?: 'default' | 'sm'; variant?: 'default' | 'secondary'; label?: string }) {
  return (
    <FormDialog
      title="Record expense"
      description="A payment made for this project."
      trigger={
        <Button size={size} variant={variant} data-testid="record-expense">
          <ArrowUpRight /> {label}
        </Button>
      }
    >
      {(close) => <ExpenseForm vendors={vendors} projects={projects} defaultProjectId={defaultProjectId} onDone={close} />}
    </FormDialog>
  );
}
