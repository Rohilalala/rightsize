// The lead form's length limits, shared by the schema (the server's rule) and
// the form (the browser's check and maxLength). A leaf module with no
// imports, so the report page can use it without loading zod.
export const LEAD_LIMITS = { email: 254, company: 120, role: 120 } as const;
