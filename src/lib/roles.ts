/**
 * Central role-based access for StreetPOS.
 *
 * Admin   — full system access
 * Manager — operations (menu, inventory, reports, POS) — no staff admin
 * Cashier — POS terminal + basic dashboard only
 */

export type AppRole = "Admin" | "Manager" | "Cashier";

export const ALL_ROLES: AppRole[] = ["Admin", "Manager", "Cashier"];

/** Normalize whatever the API / localStorage stored into a known role. */
export function normalizeRole(raw: string | null | undefined): AppRole | null {
  if (!raw) return null;
  const r = raw.trim().toLowerCase();
  if (r === "admin") return "Admin";
  if (r === "manager") return "Manager";
  if (r === "cashier") return "Cashier";
  // already correct casing
  if (raw === "Admin" || raw === "Manager" || raw === "Cashier") return raw;
  return null;
}

export function getStoredRole(): AppRole | null {
  return normalizeRole(localStorage.getItem("userRole"));
}

export function getStoredToken(): string | null {
  return localStorage.getItem("token") || localStorage.getItem("accessToken");
}

/** Every key that represents a signed-in session (single source of truth). */
export const AUTH_STORAGE_KEYS = [
  "token",
  "accessToken",
  "refreshToken",
  "fullName",
  "userRole",
] as const;

// Bumped whenever the session is torn down, so an in-flight refresh that
// resolves later knows it must NOT write its tokens back (logout race).
let authGeneration = 0;

export function getAuthGeneration(): number {
  return authGeneration;
}

export function clearAuthStorage() {
  authGeneration++;
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
}

/** 'token' is what the api client reads; 'accessToken' is the fallback key. */
export function storeAccessToken(token: string) {
  localStorage.setItem("token", token);
  localStorage.setItem("accessToken", token);
}

/** Persist a login/refresh payload (single place that writes session keys). */
export function storeAuthSession(data: {
  token?: string | null;
  refreshToken?: string | null;
  fullName?: string | null;
  role?: string | null;
}) {
  if (data.token) storeAccessToken(data.token);
  if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);
  if (data.fullName) localStorage.setItem("fullName", data.fullName);
  const role = normalizeRole(data.role);
  if (role) localStorage.setItem("userRole", role);
}

// --- Shared staff role policy + JWT identity (defense-in-depth only;
// the backend enforces these rules — localStorage guards are not tamper-proof) ---

export const ROLE_CHANGE_LOCKED_MESSAGE = "Only an Admin can change roles.";
export const PASSWORD_CHANGE_LOCKED_MESSAGE =
  "Only an Admin can set a new password.";
export const ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE =
  "Only an Admin can edit Admin accounts";
export const ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE =
  "Only an Admin can deactivate Admin accounts";
export const CREATE_STAFF_BLOCKED_MESSAGE =
  "Only an Admin can create staff accounts with a role and password.";
export const STAFF_NOT_FOUND_MESSAGE =
  "Staff member not found. Refresh the list and try again.";

/** True when the currently signed-in user is an Admin. */
export function isCurrentAdmin(currentRole?: AppRole | null): boolean {
  return (currentRole ?? getStoredRole()) === "Admin";
}

/** Managers and Admins may void paid/checked-out orders (manager override). */
export function isManagerOrAdmin(currentRole?: AppRole | null): boolean {
  const role = currentRole ?? getStoredRole();
  return role === "Admin" || role === "Manager";
}

/** Non-Admins may not edit/deactivate Admin accounts (same policy for both). */
export function canEditStaff(
  currentRole: AppRole | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  if (!currentRole) return false;
  if (normalizeRole(currentRole) === "Admin") return true;
  return normalizeRole(targetRole) !== "Admin";
}

export function canDeactivateStaff(
  currentRole: AppRole | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  return canEditStaff(currentRole, targetRole);
}

/** Role/password fields are locked when editing while not an Admin. */
export function roleAndPasswordLocked(
  isEdit: boolean,
  currentRole?: AppRole | null,
): boolean {
  return isEdit && !isCurrentAdmin(currentRole);
}

/** Typed JWT claims (only the identity claims this app reads). */
export interface JwtClaims {
  sub?: string | number;
  nameid?: string | number;
  email?: string;
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"?:
    | string
    | number;
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"?: string;
  [key: string]: unknown;
}

// Backend emits ClaimTypes.NameIdentifier/Email (IdentityExtensions.AddCustomClaims);
// JwtSecurityTokenHandler maps those to "nameid"/"email" in the raw JWT payload,
// while inbound-mapped tokens may carry "sub" or the long claim URIs. Accept all.
const NAME_IDENTIFIER_CLAIM =
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier";
const EMAIL_CLAIM =
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress";

export function getJwtClaims(): JwtClaims | null {
  try {
    const payload = getStoredToken()?.split(".")[1];
    if (!payload) return null;
    return JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as JwtClaims;
  } catch {
    return null;
  }
}

/** Current user id from JWT sub/nameid claims, or null. */
export function getCurrentUserId(): number | null {
  const claims = getJwtClaims();
  const idClaim = claims?.sub ?? claims?.nameid ?? claims?.[NAME_IDENTIFIER_CLAIM];
  const id = Number(idClaim);
  return idClaim != null && Number.isFinite(id) && id ? id : null;
}

/** Current user email from JWT email claim, or null. */
export function getCurrentEmail(): string | null {
  const claims = getJwtClaims();
  const emailClaim = claims?.email ?? claims?.[EMAIL_CLAIM];
  return typeof emailClaim === "string" && emailClaim ? emailClaim : null;
}

/**
 * Identity is matched by id/email claims ONLY (no fullName equality).
 * Returns false when neither claim is present/matching.
 */
export function isSelfUser(user: { id: number; email: string }): boolean {
  const currentId = getCurrentUserId();
  if (currentId != null && currentId === Number(user.id)) return true;
  const currentEmail = getCurrentEmail();
  if (
    currentEmail &&
    user.email &&
    currentEmail.trim().toLowerCase() === user.email.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

/** Default landing page after login (and when role is denied a page). */
export function homePathForRole(role: AppRole | null): string {
  switch (role) {
    case "Cashier":
      return "/cashier";
    case "Manager":
      return "/dashboard";
    case "Admin":
      return "/dashboard";
    default:
      return "/login";
  }
}

/** Which roles may open each app path (must stay in sync with AppRouter). */
export const ROUTE_ROLES: Record<string, AppRole[]> = {
  "/dashboard": ["Admin", "Manager"],
  "/cashier": ["Admin", "Manager", "Cashier"],
  "/inventory": ["Admin", "Manager"],
  "/menu": ["Admin", "Manager"],
  "/categories": ["Admin", "Manager"],
  "/promotions": ["Admin", "Manager"],
  "/addons": ["Admin", "Manager"],
  "/manager": ["Admin", "Manager"],
  "/reports": ["Admin", "Manager"],
  "/users": ["Admin"],
};

export function canAccessPath(role: AppRole | null, path: string): boolean {
  if (!role) return false;
  // exact match first
  const allowed = ROUTE_ROLES[path];
  if (allowed) return allowed.includes(role);
  // prefix match for nested paths
  const key = Object.keys(ROUTE_ROLES).find(
    (k) => path === k || path.startsWith(k + "/"),
  );
  if (key) return ROUTE_ROLES[key].includes(role);
  return false;
}

export const ROLE_LABELS: Record<AppRole, string> = {
  Admin: "Administrator",
  Manager: "Manager",
  Cashier: "Cashier",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  Admin: "Full access — staff, menu, inventory, reports, POS",
  Manager: "Operations — menu, inventory, promotions, reports, POS",
  Cashier: "POS terminal only — take orders and collect payments",
};
