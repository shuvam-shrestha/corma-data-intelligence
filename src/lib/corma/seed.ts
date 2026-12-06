import type { AppState, Attribute, Profile, RawRecord, Source } from "./types";

export const CORE_ATTRIBUTES: Attribute[] = [
  { key: "employee_id", label: "Employee ID", type: "string" },
  { key: "first_name", label: "First name", type: "string" },
  { key: "last_name", label: "Last name", type: "string" },
  { key: "full_name", label: "Full name", type: "string", derived: true },
  { key: "email", label: "Email", type: "email" },
  { key: "department", label: "Department", type: "string" },
  { key: "job_title", label: "Job title", type: "string" },
  { key: "manager", label: "Manager", type: "person" },
  { key: "location", label: "Location", type: "string" },
  { key: "employment_status", label: "Employment status", type: "status" },
  { key: "start_date", label: "Start date", type: "date" },
];

// [id, first, last, wdDept, gDept, wdTitle, gTitle, wdManager, gManager, wdLoc, gLoc, wdStatus, gSuspended, start, costCenter]
type Row = [string, string, string, string, string, string, string, string, string, string, string, string, string, string, string];
const ROWS: Row[] = [
  ["EMP001", "Alex", "Morgan", "Engineering", "Tech", "Senior Data Analyst", "Data Analyst", "EMP002", "", "New York", "NYC", "Active", "false", "2021-03-15", "CC-1040"],
  ["EMP002", "Sarah", "Chen", "Human Resources", "HR", "HR Manager", "People Manager", "", "", "New York", "New York City", "Active", "false", "2019-06-03", "CC-2010"],
  ["EMP003", "David", "Wilson", "Engineering", "Engineering", "Software Engineer", "Software Engineer", "", "", "New York City", "NYC", "Active", "false", "2018-01-22", "CC-1040"],
  ["EMP004", "Emma", "Davis", "Technology", "Tech", "Product Manager", "Product Manager", "EMP003", "EMP003", "San Francisco", "San Francisco", "Active", "false", "2020-09-14", "CC-1050"],
  ["EMP005", "James", "Miller", "Finance", "Finance", "Financial Analyst", "Finance Analyst", "EMP009", "EMP009", "London", "London", "Active", "false", "2022-02-01", "CC-3010"],
  ["EMP006", "Olivia", "Brown", "Marketing", "Marketing", "Marketing Manager", "Marketing Manager", "", "", "New York", "NYC", "Active", "false", "2019-11-11", "CC-4010"],
  ["EMP007", "Noah", "Taylor", "Engineering", "Tech", "Backend Engineer", "Backend Engineer", "EMP003", "EMP003", "New York", "NYC", "Active", "false", "2021-07-19", "CC-1040"],
  ["EMP008", "Sophia", "Anderson", "Human Resources", "People", "Talent Acquisition Lead", "Recruiter", "EMP002", "EMP002", "London", "London", "Active", "false", "2020-04-06", "CC-2010"],
  ["EMP009", "Liam", "Thomas", "Finance", "Finance", "Finance Manager", "Finance Manager", "", "", "London", "London", "Active", "false", "2017-08-28", "CC-3010"],
  ["EMP010", "Ava", "Martin", "Operations", "Operations", "Operations Manager", "Operations Manager", "", "", "New York", "New York City", "Active", "false", "2018-05-14", "CC-5010"],
  ["EMP011", "Ethan", "White", "Engineering", "Technology", "DevOps Engineer", "DevOps Engineer", "EMP003", "EMP003", "San Francisco", "San Francisco", "Active", "false", "2022-10-03", "CC-1040"],
  ["EMP012", "Isabella", "Harris", "Marketing", "Marketing", "Growth Analyst", "Growth Analyst", "EMP006", "EMP006", "New York", "NYC", "Active", "false", "2023-01-09", "CC-4010"],
  ["EMP013", "Mason", "Clark", "Engineering", "Tech", "Data Engineer", "Data Engineer", "EMP003", "EMP003", "San Francisco", "San Francisco", "Active", "false", "2021-12-06", "CC-1040"],
  ["EMP014", "Mia", "Lewis", "Finance", "Accounting", "Accountant", "Accountant", "EMP009", "EMP009", "London", "London", "Active", "false", "2022-06-20", "CC-3020"],
  ["EMP015", "Lucas", "Walker", "Operations", "Finance", "Business Analyst", "Business Analyst", "EMP010", "EMP010", "New York", "NYC", "Active", "false", "2023-03-27", "CC-5010"],
  ["EMP016", "Charlotte", "Hall", "Human Resources", "HR", "HR Specialist", "HR Specialist", "EMP002", "EMP002", "New York", "New York City", "Active", "false", "2021-09-13", "CC-2010"],
  ["EMP017", "Benjamin", "Young", "Engineering", "Engineering", "QA Engineer", "QA Engineer", "EMP003", "EMP003", "New York", "NYC", "On Leave", "false", "2020-02-17", "CC-1040"],
  ["EMP018", "Amelia", "King", "Marketing", "Marketing", "Content Strategist", "Content Strategist", "EMP006", "", "London", "London", "Active", "false", "2022-08-08", "CC-4010"],
  ["EMP019", "Henry", "Scott", "Operations", "Operations", "Project Manager", "Project Manager", "EMP010", "EMP010", "New York", "NYC", "Active", "false", "2019-03-04", "CC-5010"],
  ["EMP020", "Evelyn", "Green", "Engineering", "Tech", "ML Engineer", "Machine Learning Engineer", "EMP003", "EMP003", "San Francisco", "San Francisco", "Active", "false", "2023-05-15", "CC-1060"],
];

const email = (f: string, l: string) => `${f.toLowerCase()}.${l.toLowerCase()}@acmetech.com`;
const byId = Object.fromEntries(ROWS.map((r) => [r[0], r]));
const emailOf = (id: string) => (id ? email(byId[id][1], byId[id][2]) : "");

export const WORKDAY_RECORDS: RawRecord[] = ROWS.map((r) => ({
  employee_id: r[0], first_name: r[1], last_name: r[2], work_email: email(r[1], r[2]),
  department_name: r[3], business_title: r[5], manager_email: emailOf(r[7]),
  office_location: r[9], employment_status: r[11], hire_date: r[13], cost_center_code: r[14],
}));

const googleRow = (r: Row): RawRecord => ({
  employeeId: r[0], givenName: r[1], familyName: r[2], primaryEmail: email(r[1], r[2]),
  department: r[4], title: r[6], manager: emailOf(r[8]), location: r[10],
  suspended: r[12], creationTime: `${r[13]}T09:00:00Z`,
});

export const GOOGLE_RECORDS: RawRecord[] = [
  ...ROWS.map(googleRow),
  // Deliberate data-quality cases: a stale duplicate account and an account without an ID.
  { employeeId: "EMP016", givenName: "Charlotte", familyName: "Hall", primaryEmail: "charlotte.hall@acmetech", department: "HR", title: "HR Specialist", manager: "", location: "NYC", suspended: "true", creationTime: "2020-01-10T09:00:00Z" },
  { employeeId: "", givenName: "Contractor", familyName: "Account", primaryEmail: "contractor01@acmetech.com", department: "Tech", title: "Contractor", manager: "", location: "NYC", suspended: "false", creationTime: "2024-02-01T09:00:00Z" },
];

export const SOURCES: Record<"workday" | "google", Source> = {
  workday: {
    id: "workday", name: "Workday", type: "HRIS", connected: false, lastSync: null, syncCount: 0,
    fields: [
      { name: "employee_id", type: "string", suggested: "employee_id", confidence: "high" },
      { name: "first_name", type: "string", suggested: "first_name", confidence: "high" },
      { name: "last_name", type: "string", suggested: "last_name", confidence: "high" },
      { name: "work_email", type: "email", suggested: "email", confidence: "high" },
      { name: "department_name", type: "string", suggested: "department", confidence: "high" },
      { name: "business_title", type: "string", suggested: "job_title", confidence: "high" },
      { name: "manager_email", type: "email", suggested: "manager", confidence: "medium" },
      { name: "office_location", type: "string", suggested: "location", confidence: "high" },
      { name: "employment_status", type: "string", suggested: "employment_status", confidence: "high" },
      { name: "hire_date", type: "date", suggested: "start_date", confidence: "medium" },
      { name: "cost_center_code", type: "string", suggested: null, confidence: "none" },
    ],
  },
  google: {
    id: "google", name: "Google Workspace", type: "Identity Provider", connected: false, lastSync: null, syncCount: 0,
    fields: [
      { name: "employeeId", type: "string", suggested: "employee_id", confidence: "high" },
      { name: "givenName", type: "string", suggested: "first_name", confidence: "medium" },
      { name: "familyName", type: "string", suggested: "last_name", confidence: "medium" },
      { name: "primaryEmail", type: "email", suggested: "email", confidence: "high" },
      { name: "department", type: "string", suggested: "department", confidence: "high" },
      { name: "title", type: "string", suggested: "job_title", confidence: "medium" },
      { name: "manager", type: "email", suggested: "manager", confidence: "medium" },
      { name: "location", type: "string", suggested: "location", confidence: "high" },
      { name: "suspended", type: "boolean", suggested: "employment_status", confidence: "low" },
      { name: "creationTime", type: "date", suggested: "start_date", confidence: "low" },
    ],
  },
};

const nameOf = (id: string) => (id ? `${byId[id][1]} ${byId[id][2]}` : "");

// Profiles as they exist in Corma today, from an earlier unconfigured import.
function initialProfiles(): Record<string, Profile> {
  const out: Record<string, Profile> = {};
  for (const r of ROWS) {
    const values: Record<string, string> = {
      employee_id: r[0], first_name: r[1], last_name: r[2], full_name: `${r[1]} ${r[2]}`,
      email: email(r[1], r[2]), department: r[4], job_title: r[5],
      manager: r[0] === "EMP005" || r[0] === "EMP018" ? "" : nameOf(r[7]),
      location: r[10], employment_status: "Active", start_date: r[13],
    };
    const manual: string[] = [];
    if (r[0] === "EMP020") { values.job_title = "Machine Learning Specialist"; manual.push("job_title"); }
    out[r[0]] = { employee_id: r[0], values, manual, protectedAttributes: [] };
  }
  return out;
}

export function seedState(): AppState {
  const now = "2026-11-02T09:00:00.000Z";
  return {
    sources: structuredClone(SOURCES),
    records: { workday: structuredClone(WORKDAY_RECORDS), google: structuredClone(GOOGLE_RECORDS) },
    mappings: [],
    mappingDraft: null,
    customAttributes: [],
    groups: [],
    priority: ["first_name", "last_name", "email", "department", "job_title", "manager", "location", "employment_status", "start_date"].map((a) => ({
      attribute: a,
      order: a === "email" ? ["google", "workday"] : ["workday", "google"],
      empty: "keep",
    })),
    profiles: initialProfiles(),
    alerts: [],
    history: [{ id: "h0", action: "Workspace created", description: "Acme Technologies workspace created with 20 employee profiles from a previous import.", timestamp: now, affected: 20 }],
    decisions: {},
  };
}

export const SUGGESTED_GROUPS = [
  { attribute: "department", standard: "Engineering", values: ["Engineering", "Tech", "Technology"], explanation: "Common abbreviations and synonyms of Engineering." },
  { attribute: "department", standard: "Human Resources", values: ["Human Resources", "HR", "People"], explanation: "“People” is ambiguous — it may mean HR or a broader People & Culture team. Confirm before approving." },
  { attribute: "department", standard: "Finance", values: ["Finance", "Accounting"], explanation: "Accounting usually sits inside Finance at Acme." },
  { attribute: "location", standard: "New York", values: ["New York", "NYC", "New York City"], explanation: "Different spellings of the same city." },
];

export const NEW_VALUE_SCENARIO = { value: "AI Research", employees: ["EMP013", "EMP020"] };
