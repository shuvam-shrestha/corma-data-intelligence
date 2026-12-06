export type SourceId = "workday" | "google";
export type FieldType = "string" | "email" | "date" | "boolean";
export type AttrType = "string" | "email" | "person" | "status" | "date";

export interface Attribute {
  key: string;
  label: string;
  type: AttrType;
  custom?: boolean;
  derived?: boolean;
}

export interface SourceField {
  name: string;
  type: FieldType;
  suggested: string | null;
  confidence: "high" | "medium" | "low" | "none";
}

export interface Source {
  id: SourceId;
  name: string;
  type: "HRIS" | "Identity Provider";
  connected: boolean;
  lastSync: string | null;
  syncCount: number;
  fields: SourceField[];
}

export type RawRecord = Record<string, string>;

export type MappingStatus = "suggested" | "accepted" | "rejected" | "custom" | "ignored";
export interface FieldMapping {
  id: string;
  sourceId: SourceId;
  sourceField: string;
  destination: string | null;
  status: MappingStatus;
  transformation?: string;
  updatedAt: string;
}

export interface ValueGroup {
  id: string;
  attribute: string;
  standard: string;
  values: string[];
  status: "suggested" | "approved" | "rejected";
  explanation: string;
}

export type EmptyBehaviour = "keep" | "secondary" | "clear";
export interface PriorityRule {
  attribute: string;
  order: SourceId[];
  empty: EmptyBehaviour;
}

export interface Profile {
  employee_id: string;
  values: Record<string, string>;
  manual: string[];
  /** Attributes the administrator explicitly kept during review; later syncs must not overwrite them. */
  protectedAttributes: string[];
}

export interface Alert {
  id: string;
  detectedAt: string;
  sourceId: SourceId;
  attribute: string;
  value: string;
  employeeIds: string[];
  status: "open" | "resolved" | "ignored" | "deferred";
  resolution?: string;
}

export interface HistoryEntry {
  id: string;
  action: string;
  description: string;
  timestamp: string;
  affected: number;
}

export type Decision = "apply" | "keep" | "exclude";

export interface AppState {
  sources: Record<SourceId, Source>;
  records: Record<SourceId, RawRecord[]>;
  mappings: FieldMapping[];
  mappingDraft: FieldMapping[] | null;
  customAttributes: Attribute[];
  groups: ValueGroup[];
  priority: PriorityRule[];
  profiles: Record<string, Profile>;
  alerts: Alert[];
  history: HistoryEntry[];
  decisions: Record<string, Decision>;
}
