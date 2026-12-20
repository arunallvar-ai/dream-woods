/** Row shapes returned by Supabase for each table / view. Money is always integer paise. */

export interface WorkspaceSettingsRow {
  id: string;
  workspace_id: string;
  gst_on_finalised_enabled: boolean;
  gst_on_additional_work_enabled: boolean;
  require_client_contact: boolean;
  row_version: number;
}

export interface ProjectTypeRow {
  id: string;
  workspace_id: string;
  name: string;
  archived_at: string | null;
  row_version: number;
}

export interface GstRateRow {
  id: string;
  workspace_id: string;
  label: string;
  rate_bps: number;
  is_active: boolean;
  is_default: boolean;
  row_version: number;
}

export interface ClientRow {
  id: string;
  workspace_id: string;
  name: string;
  maps_url: string | null;
  manual_location: string | null;
  contact_number: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  row_version: number;
}
export interface ClientListItem extends ClientRow {
  projects: { count: number }[];
}

export interface VendorRow {
  id: string;
  workspace_id: string;
  name: string;
  contact_number: string | null;
  category: string;
  address: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  row_version: number;
}

export interface ProjectRow {
  id: string;
  workspace_id: string;
  client_id: string;
  project_type_id: string | null;
  name: string;
  status: 'active' | 'on_hold' | 'completed' | 'cancelled';
  proposal_paise: number;
  finalised_base_paise: number;
  gst_enabled: boolean;
  gst_rate_bps: number;
  finalised_gst_paise: number;
  created_at: string;
  updated_at: string;
  row_version: number;
}

/** public.project_financials — every figure derived from active records. */
export interface ProjectFinancialsRow {
  project_id: string;
  workspace_id: string;
  client_id: string;
  project_name: string;
  status: ProjectRow['status'];
  project_type_id: string | null;
  project_type_name: string | null;
  client_name: string;
  created_at: string;
  proposal_paise: number;
  finalised_base_paise: number;
  gst_enabled: boolean;
  gst_rate_bps: number;
  finalised_gst_paise: number;
  finalised_total_paise: number;
  additional_base_paise: number;
  additional_gst_paise: number;
  additional_count: number;
  total_value_paise: number;
  income_paise: number;
  expense_paise: number;
  last_activity_at: string;
}

export interface AdditionalWorkRow {
  id: string;
  workspace_id: string;
  project_id: string;
  description: string;
  base_paise: number;
  gst_enabled: boolean;
  gst_rate_bps: number;
  gst_paise: number;
  total_paise: number;
  created_at: string;
  updated_at: string;
  row_version: number;
}

export interface TransactionRow {
  id: string;
  workspace_id: string;
  project_id: string;
  client_id: string;
  kind: 'income' | 'expense';
  amount_paise: number;
  paid_on: string;
  vendor_id: string | null;
  payee_name: string | null;
  purpose: string | null;
  note: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
  updated_at: string;
  row_version: number;
}
export interface TransactionListItem extends TransactionRow {
  vendors: { name: string; category: string } | null;
  projects: { name: string } | null;
  clients: { name: string } | null;
}

export interface DashboardTotals {
  active_projects: number;
  total_clients: number;
  income_paise: number;
  expense_paise: number;
}

export interface ReportProjectRow {
  project_id: string;
  project_name: string;
  client_id: string;
  client_name: string;
  project_type_name: string | null;
  status: string;
  total_value_paise: number;
  income_paise: number;
  expense_paise: number;
}
export interface ReportMonthRow {
  month: string;
  income_paise: number;
  expense_paise: number;
}
