export type PlanTier = "starter" | "pro" | "enterprise";

export type CustomerStatus = "active" | "trialing" | "past_due" | "canceled";

export type Role = "owner" | "admin" | "member" | "viewer";

export type Currency = "MXN" | "USD";

export type ApiKeyScope =
  | "read:customers"
  | "write:customers"
  | "read:billing"
  | "read:metrics";

export type Permission =
  | "dashboard:view"
  | "customers:view"
  | "customers:create"
  | "customers:export"
  | "billing:view"
  | "billing:manage"
  | "team:view"
  | "team:invite"
  | "team:manage_roles"
  | "keys:view"
  | "keys:manage"
  | "settings:view"
  | "settings:manage";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  currency: Currency;
  plan: PlanTier;
  seatsUsed: number;
  seatsLimit: number;
  apiCallsUsed: number;
  apiCallsLimit: number;
  billingEmail: string;
  webhookUrl: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  workspaceId: string;
  company: string;
  contactName: string;
  email: string;
  plan: PlanTier;
  status: CustomerStatus;
  mrr: number;
  seats: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface MonthlyRevenuePoint {
  month: string;
  label: string;
  mrr: number;
  newMrr: number;
  expansionMrr: number;
  contractionMrr: number;
  churnedMrr: number;
  activeCustomers: number;
}

export interface ActivityItem {
  id: string;
  workspaceId: string;
  actor: string;
  action: string;
  target: string;
  category: "customer" | "billing" | "team" | "security";
  createdAt: string;
}

export interface Invoice {
  id: string;
  workspaceId: string;
  number: string;
  amount: number;
  currency: Currency;
  status: "paid" | "open" | "void";
  issuedAt: string;
  periodLabel: string;
}

export interface TeamMember {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "invited";
  joinedAt: string;
  lastSeenAt: string | null;
}

export interface ApiKeyRecord {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface CreatedApiKey {
  record: ApiKeyRecord;
  secret: string;
}

export interface DashboardKpis {
  mrr: number;
  previousMrr: number;
  mrrDeltaPct: number;
  activeCustomers: number;
  trialingCustomers: number;
  pastDueCustomers: number;
  churnRatePct: number;
  netRetentionPct: number;
  arpa: number;
}

export interface DashboardOverview {
  workspace: Workspace;
  kpis: DashboardKpis;
  revenueSeries: MonthlyRevenuePoint[];
  recentActivity: ActivityItem[];
  invoices: Invoice[];
  planBreakdown: Record<PlanTier, { count: number; mrr: number }>;
}

export type CustomerSortField = "company" | "plan" | "status" | "mrr" | "createdAt";
export type SortDirection = "asc" | "desc";

export interface CustomerListQuery {
  workspaceId: string;
  search?: string;
  plan?: PlanTier | "all";
  status?: CustomerStatus | "all";
  sortBy?: CustomerSortField;
  sortDir?: SortDirection;
  page?: number;
  pageSize?: number;
}

export interface CustomerListResult {
  items: Customer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totalMrrFiltered: number;
}

export interface CreateCustomerInput {
  workspaceId: string;
  company: string;
  contactName: string;
  email: string;
  plan: PlanTier;
  status: CustomerStatus;
  mrr: number;
  seats: number;
  actorRole: Role;
}

export interface InviteMemberInput {
  workspaceId: string;
  name: string;
  email: string;
  role: Role;
  actorRole: Role;
}

export interface UpdateMemberRoleInput {
  workspaceId: string;
  memberId: string;
  role: Role;
  actorRole: Role;
}

export interface CreateApiKeyInput {
  workspaceId: string;
  name: string;
  scopes: ApiKeyScope[];
  actorRole: Role;
}

export interface RevokeApiKeyInput {
  workspaceId: string;
  keyId: string;
  actorRole: Role;
}

export interface UpdateWorkspaceInput {
  workspaceId: string;
  name?: string;
  billingEmail?: string;
  webhookUrl?: string;
  plan?: PlanTier;
  actorRole: Role;
}
