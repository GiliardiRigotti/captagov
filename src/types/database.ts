export type OrganizationType = "CITY_HALL" | "CONSULTANCY" | "MUNICIPAL_ASSOCIATION" | "PUBLIC_CONSORTIUM" | "NONPROFIT";
export type AppRole = "PLATFORM_ADMIN" | "ORGANIZATION_ADMIN" | "MUNICIPAL_MANAGER" | "CAPTURE_MANAGER" | "SECRETARIAT_MANAGER" | "PROJECT_EDITOR" | "TECHNICAL_REVIEWER" | "LEGAL_REVIEWER" | "FINANCIAL_REVIEWER" | "VIEWER";
export interface Municipality { id: string; tenant_id: string; name: string; state: string; ibge_code: string | null; population: number | null; }
export interface Secretariat { id: string; tenant_id: string; municipality_id: string; name: string; acronym: string | null; description: string | null; }
