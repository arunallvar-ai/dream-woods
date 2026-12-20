'use client';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, UserPlus } from 'lucide-react';
import { FormDialog } from '@/components/shared/form-dialog';
import { ExpenseForm } from '@/components/finance/expense-form';
import { IncomeForm, type ClientOption, type ProjectOptionItem } from '@/components/finance/income-form';
import { cn } from '@/lib/utils/cn';

const tile =
  'surface-card group flex min-h-[5.5rem] flex-col items-start justify-between gap-3 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 active:scale-[0.97] md:flex-row md:items-center md:justify-start md:gap-3.5';

function Tile({ icon, label, tone }: { icon: React.ReactNode; label: string; tone: string }) {
  return (
    <>
      <span className={cn('grid size-10 place-items-center rounded-xl [&_svg]:size-5', tone)}>{icon}</span>
      <span className="text-sm font-extrabold leading-tight">{label}</span>
    </>
  );
}

export function QuickActions({
  clients,
  projects,
  vendors,
}: {
  clients: ClientOption[];
  projects: ProjectOptionItem[];
  vendors: { id: string; name: string; category: string }[];
}) {
  return (
    <section aria-label="Quick actions" className="grid grid-cols-3 gap-3">
      <Link href="/dashboard/clients/new" className={tile} data-testid="quick-add-client">
        <Tile icon={<UserPlus />} label="Add Client" tone="bg-primary/15 text-primary dark:text-accent" />
      </Link>
      <FormDialog
        title="Record income"
        description="A payment received from a client."
        trigger={
          <button type="button" className={tile} data-testid="quick-record-income">
            <Tile icon={<ArrowDownLeft />} label="Record Income" tone="bg-income-soft text-income" />
          </button>
        }
      >
        {(close) => <IncomeForm clients={clients} projects={projects} onDone={close} />}
      </FormDialog>
      <FormDialog
        title="Record expense"
        description="A payment made to a vendor, contractor or anyone else."
        trigger={
          <button type="button" className={tile} data-testid="quick-record-expense">
            <Tile icon={<ArrowUpRight />} label="Record Expense" tone="bg-expense-soft text-expense" />
          </button>
        }
      >
        {(close) => <ExpenseForm vendors={vendors} projects={projects} onDone={close} />}
      </FormDialog>
    </section>
  );
}
