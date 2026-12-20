import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FinancialSummary } from '@/components/finance/financial-summary';
import type { ProjectFinancialsRow } from '@/types/db';

const base: ProjectFinancialsRow = {
  project_id: 'p', workspace_id: 'w', client_id: 'c', project_name: 'P', status: 'active', project_type_id: null, project_type_name: null,
  client_name: 'C', created_at: '2026-01-01', proposal_paise: 0, finalised_base_paise: 0, gst_enabled: false, gst_rate_bps: 0,
  finalised_gst_paise: 0, finalised_total_paise: 0, additional_base_paise: 0, additional_gst_paise: 0, additional_count: 0,
  total_value_paise: 0, income_paise: 0, expense_paise: 0, last_activity_at: '2026-01-01',
};
const rupees = (n: number) => n * 100;

describe('FinancialSummary', () => {
  it('uses total project value as the one denominator for every percentage', () => {
    render(<FinancialSummary project={{ ...base, total_value_paise: rupees(1298000), income_paise: rupees(500000), expense_paise: rupees(200000) }} />);
    expect(screen.getByTestId('summary-total')).toHaveTextContent('₹12,98,000');
    expect(screen.getByTestId('summary-income-pct')).toHaveTextContent('38.52%');
    expect(screen.getByTestId('summary-expense-pct')).toHaveTextContent('15.41%');
    expect(screen.getByTestId('summary-pending')).toHaveTextContent('₹7,98,000');
    expect(screen.getByTestId('summary-pending-pct')).toHaveTextContent('61.48%');
    expect(screen.getByTestId('summary-balance')).toHaveTextContent('₹3,00,000');
    expect(screen.getByTestId('summary-balance-pct')).toHaveTextContent('23.11%');
  });

  it('shows "—" for percentages when the project has no value yet (never divides by zero)', () => {
    render(<FinancialSummary project={{ ...base, income_paise: rupees(1000) }} />);
    for (const id of ['summary-income-pct', 'summary-expense-pct', 'summary-pending-pct', 'summary-balance-pct']) {
      expect(screen.getByTestId(id)).toHaveTextContent('—');
    }
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });

  it('does not cap percentages at 100 and surfaces over-collection explicitly', () => {
    render(<FinancialSummary project={{ ...base, total_value_paise: rupees(100000), income_paise: rupees(150000), expense_paise: rupees(120000) }} />);
    expect(screen.getByTestId('summary-income-pct')).toHaveTextContent('150%');
    expect(screen.getByTestId('summary-expense-pct')).toHaveTextContent('120%');
    expect(screen.getByTestId('summary-pending')).toHaveTextContent('−₹50,000');
    expect(screen.getByText('Over-collected')).toBeInTheDocument();
    expect(screen.getByText('Above project value')).toBeInTheDocument();
  });

  it('shows a negative cash balance with its sign and a label', () => {
    render(<FinancialSummary project={{ ...base, total_value_paise: rupees(100000), income_paise: rupees(10000), expense_paise: rupees(40000) }} />);
    expect(screen.getByTestId('summary-balance')).toHaveTextContent('−₹30,000');
    expect(screen.getByTestId('summary-balance-pct')).toHaveTextContent('−30%');
    expect(screen.getByText('Negative')).toBeInTheDocument();
  });
});
