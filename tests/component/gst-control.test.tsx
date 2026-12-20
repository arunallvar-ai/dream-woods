import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GstControl } from '@/components/finance/gst-control';
import { GST_RATES } from './helpers';

function Harness({ base = '100000', allowed = true, initial = { enabled: false, rateBps: 0 }, onChange = vi.fn() }) {
  const [state, setState] = React.useState(initial);
  return (
    <GstControl
      idPrefix="t"
      enabled={state.enabled}
      rateBps={state.rateBps}
      onChange={(n) => {
        onChange(n);
        setState(n);
      }}
      rates={GST_RATES}
      baseText={base}
      allowed={allowed}
      baseLabel="Base"
      totalLabel="Total incl. GST"
    />
  );
}

describe('GstControl', () => {
  it('is optional: off by default and shows no percentage selector', () => {
    render(<Harness />);
    expect(screen.getByRole('switch', { name: 'Add GST' })).not.toBeChecked();
    expect(screen.queryByLabelText('GST percentage')).not.toBeInTheDocument();
  });

  it('turning GST on selects the default rate and previews the exact amounts', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Add GST' }));
    expect(onChange).toHaveBeenLastCalledWith({ enabled: true, rateBps: 1800 });
    const preview = screen.getByTestId('t-gst-preview');
    expect(preview).toHaveTextContent('₹1,00,000');
    expect(preview).toHaveTextContent('₹18,000');
    expect(preview).toHaveTextContent('₹1,18,000');
  });

  it('offers only active rates and recalculates when the percentage changes', async () => {
    render(<Harness initial={{ enabled: true, rateBps: 1800 }} />);
    const select = screen.getByLabelText('GST percentage');
    const labels = Array.from(select.querySelectorAll('option')).map((o) => o.textContent);
    expect(labels).toEqual(['5%', '12%', '18%']); // 28% is disabled in Settings
    await userEvent.selectOptions(select, '5%');
    expect(screen.getByTestId('t-gst-preview')).toHaveTextContent('₹5,000');
    expect(screen.getByTestId('t-gst-preview')).toHaveTextContent('₹1,05,000');
  });

  it('keeps a previously applied rate visible even if it was later disabled (snapshot)', () => {
    render(<Harness initial={{ enabled: true, rateBps: 2800 }} />);
    expect(screen.getByRole('option', { name: /28% \(rate applied earlier\)/ })).toBeInTheDocument();
  });

  it('rounds GST half-up to the paisa', () => {
    render(<Harness base="0.05" initial={{ enabled: true, rateBps: 1800 }} />);
    // 5 paise × 18% = 0.9 paise → 1 paisa
    expect(screen.getByTestId('t-gst-preview')).toHaveTextContent('₹0.01');
  });

  it('cannot be switched on when GST is disabled in Settings', () => {
    render(<Harness allowed={false} />);
    expect(screen.getByRole('switch', { name: 'Add GST' })).toBeDisabled();
    expect(screen.getByText(/switched off in Settings/i)).toBeInTheDocument();
  });

  it('switching off clears the rate', async () => {
    const onChange = vi.fn();
    render(<Harness initial={{ enabled: true, rateBps: 1200 }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Add GST' }));
    expect(onChange).toHaveBeenLastCalledWith({ enabled: false, rateBps: 0 });
  });
});
