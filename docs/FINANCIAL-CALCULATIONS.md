# Financial calculations

All amounts are **integer paise**; GST rates are **basis points** (18% = 1800). Implemented in `src/lib/financial/` and mirrored by generated columns.

## Project value
```
finalised GST          = round_half_up(finalised_base × rate_bps / 10 000)        (0 if GST off)
finalised total        = finalised_base + finalised GST
additional work total  = Σ over non-deleted entries of (base + its own GST)
TOTAL PROJECT VALUE    = finalised total + additional work total
```
The **proposal value is stored separately and never added**. Each additional-work entry has its own GST on/off and rate.

## Per-project summary — one denominator: TOTAL PROJECT VALUE
```
income %    = income   / total × 100
expense %   = expense  / total × 100
pending     = total − income          pending % = pending / total × 100
cash balance= income − expense        balance % = balance / total × 100
```
- Percentages are rounded to 2 decimals using exact integer maths and are **never capped at 100**.
- If total value is 0 every percentage is shown as **"—"** (no division by zero, no NaN).
- Negative numbers are shown with a minus sign: pending < 0 means the client paid more than the project value (an explicit "Over-collected" label and amount is shown); a negative cash balance carries a "Negative" badge.
- Voided (reversed) transactions and deleted additional work are excluded everywhere.

Worked example (also an automated e2e test): finalised ₹10,00,000 + 18% = ₹11,80,000; additional ₹1,00,000 + 18% = ₹1,18,000 → total **₹12,98,000**. Income ₹5,00,000 → 38.52 %; expenses ₹2,00,000 → 15.41 %; pending ₹7,98,000 → 61.48 %; balance ₹3,00,000 → 23.11 %.

## Rounding
Half-up to the nearest paisa, computed once, in the database. Totals are sums of already-rounded components, so lines always add up to the displayed total.
Limit: a single amount may not exceed ₹1,00,00,00,00,000 (10¹³ paise).

## Dashboard "Total Clients / Income / Expenses / Active Projects"
- Income and expenses sum non-voided transactions across the workspace.
- *Active Projects* counts projects whose status is `active` (approved definition — see docs/DECISIONS-AND-LIMITATIONS.md).
