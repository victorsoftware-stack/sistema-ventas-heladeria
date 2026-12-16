import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";
import { getClientIp } from "@/lib/rate-limit";

export type UserRole = "ADMIN" | "CASHIER";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export async function logAuditEvent(params: {
  actorId?: string | null;
  actorEmail?: string;
  action: string;
  resource: string;
  status: "SUCCESS" | "DENIED" | "ERROR";
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const db = getDb();
    await db.insert(auditLogs).values({
      actorId: params.actorId ?? null,
      actorEmail: params.actorEmail ?? "anonymous",
      action: params.action,
      resource: params.resource,
      status: params.status,
      ipAddress: params.ipAddress ?? "unknown",
      metadata: params.metadata ?? {},
    });
  } catch {
    // Audit logging must not crash business transactions, but errors are swallowed safely without exposing internals
  }
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    const hdrs = await headers();
    const session = await auth.api.getSession({ headers: hdrs });
    if (!session?.user) {
      return null;
    }
    const role = session.user.role === "ADMIN" ? "ADMIN" : "CASHIER";
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role,
    };
  } catch {
    return null;
  }
}

export async function requireApiAuth(
  allowedRoles: UserRole[] = ["ADMIN", "CASHIER"],
  resource = "api"
): Promise<
  | { user: AuthenticatedUser; ip: string; errorResponse?: never }
  | { user?: never; ip: string; errorResponse: NextResponse }
> {
  const hdrs = await headers();
  const ip = getClientIp(hdrs);
  const user = await getAuthenticatedUser();

  if (!user) {
    await logAuditEvent({
      action: "AUTH_REQUIRED",
      resource,
      status: "DENIED",
      ipAddress: ip,
    });
    return {
      ip,
      errorResponse: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    await logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      action: "RBAC_FORBIDDEN",
      resource,
      status: "DENIED",
      ipAddress: ip,
      metadata: { role: user.role, required: allowedRoles },
    });
    return {
      ip,
      errorResponse: NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      ),
    };
  }

  return { user, ip };
}

/**
 * Strips HTML tags and control characters for defense-in-depth against XSS/log injection.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();
}

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

/**
 * Validates external URLs to prevent SSRF (OWASP A10) and unsafe schemes.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") {
      return false;
    }
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
    if (PRIVATE_IP_PATTERNS.some((re) => re.test(hostname))) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
