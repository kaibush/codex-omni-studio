import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import net from "node:net";

export type StudioRole = "admin" | "developer" | "viewer";

export const SESSION_COOKIE_NAME = "omni_studio_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P
  }).toString("hex");
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number.parseInt(parts[1] ?? "", 10);
  const r = Number.parseInt(parts[2] ?? "", 10);
  const p = Number.parseInt(parts[3] ?? "", 10);
  const salt = parts[4] ?? "";
  const expectedHex = parts[5] ?? "";
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
    return false;
  }
  try {
    const derived = scryptSync(password, salt, expectedHex.length / 2, { N: n, r, p });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function timingSafeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isOfficialPackageId(id: string): boolean {
  return id.toLowerCase().startsWith("official.");
}

export function validateUsername(raw: string): string | null {
  const u = raw.trim().toLowerCase();
  if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(u)) return null;
  return u;
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "密码至少需要 8 位字符";
  }
  if (password.length > 128) {
    return "密码长度不能超过 128 位";
  }
  return null;
}

/**
 * Classifies whether an IPv4/IPv6 literal belongs to a non-public range
 * (loopback, RFC1918 private, link-local, metadata, multicast, CGNAT, reserved).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const ver = net.isIP(normalized);
  if (ver === 4) {
    const octets = normalized.split(".").map((n) => Number.parseInt(n, 10));
    if (octets.length !== 4 || octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
      return true;
    }
    const [a = 0, b = 0, c = 0] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
    if (a >= 224) return true; // multicast & reserved
    return false;
  }
  if (ver === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIp(mapped);
      const hexParts = mapped.split(":");
      if (hexParts.length === 2 && hexParts.every((p) => /^[0-9a-f]{1,4}$/.test(p))) {
        const hi = Number.parseInt(hexParts[0]!, 16);
        const lo = Number.parseInt(hexParts[1]!, 16);
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateOrReservedIp(ipv4);
      }
      return true;
    }
    // fc00::/7 (unique local), fe80::/10 (link-local), ff00::/8 (multicast)
    if (/^(fc|fd|fe[89ab]|ff)/i.test(normalized)) return true;
    return false;
  }
  return true;
}

export async function assertSafeDevPushTarget(
  rawUrl: string,
  opts: { allowPrivate: boolean }
): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("目标宿主地址格式无效，请填写完整 http(s):// 地址");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("仅允许 http:// 或 https:// 协议");
  }
  if (parsed.username || parsed.password) {
    throw new Error("禁止在宿主地址中内嵌用户名或密码");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!hostname) {
    throw new Error("宿主域名不能为空");
  }

  // Always block cloud metadata endpoints even if allowPrivate is enabled
  if (
    hostname === "169.254.169.254" ||
    hostname === "metadata.google.internal" ||
    hostname === "metadata.goog"
  ) {
    throw new Error("已拦截云元数据地址");
  }

  if (!opts.allowPrivate) {
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      throw new Error("出于安全策略（防 SSRF），服务端禁止热推至本机/内网域名；若宿主在本机，请切换为「浏览器直推」或填入公网 HTTPS 地址");
    }

    if (net.isIP(hostname) !== 0) {
      if (isPrivateOrReservedIp(hostname)) {
        throw new Error(`出于安全策略（防 SSRF），服务端禁止热推至私有或回环 IP (${hostname})；若宿主在本机，请切换为「浏览器直推」或填入公网 HTTPS 地址`);
      }
    } else {
      let records: Array<{ address: string }>;
      try {
        records = await lookup(hostname, { all: true });
      } catch {
        throw new Error(`目标宿主域名无法解析 (${hostname})`);
      }
      if (records.length === 0) {
        throw new Error(`目标宿主域名未返回任何 IP (${hostname})`);
      }
      for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
          throw new Error(`目标域名 ${hostname} 解析到私有或保留 IP (${rec.address})，已按 SSRF 策略拦截`);
        }
      }
    }
  }

  return parsed.toString().replace(/\/$/, "");
}

export interface RiskSignal {
  scope: "client" | "server";
  pattern: string;
  label: string;
}

const CLIENT_RISK_RULES: Array<{ rx: RegExp; label: string }> = [
  { rx: /\bdocument\.cookie\b/, label: "读取/写入 Cookie" },
  { rx: /\b(eval|Function)\s*\(/, label: "动态代码执行 (eval / Function)" },
  { rx: /\blocalStorage\b|\bsessionStorage\b/, label: "访问浏览器本地存储" },
  { rx: /\bfetch\s*\(|new\s+XMLHttpRequest|new\s+WebSocket/, label: "发起网络请求" },
  { rx: /\bdangerouslySetInnerHTML\b/, label: "直接注入原始 HTML" }
];

const SERVER_RISK_RULES: Array<{ rx: RegExp; label: string }> = [
  { rx: /\bchild_process\b|\bexecSync\b|\bspawn\b/, label: "执行系统命令 (child_process)" },
  { rx: /\bnode:fs\b|from\s+["']fs["']/, label: "访问宿主机文件系统 (fs)" },
  { rx: /\bprocess\.env\b/, label: "读取环境变量 (process.env)" },
  { rx: /\b(eval|Function)\s*\(/, label: "动态代码执行 (eval / Function)" }
];

export function scanPluginRiskSignals(input: {
  clientTsx?: string | undefined;
  serverTs?: string | undefined;
}): RiskSignal[] {
  const out: RiskSignal[] = [];
  const client = input.clientTsx ?? "";
  const server = input.serverTs ?? "";
  for (const rule of CLIENT_RISK_RULES) {
    if (rule.rx.test(client)) {
      out.push({ scope: "client", pattern: rule.rx.source, label: rule.label });
    }
  }
  for (const rule of SERVER_RISK_RULES) {
    if (rule.rx.test(server)) {
      out.push({ scope: "server", pattern: rule.rx.source, label: rule.label });
    }
  }
  return out;
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by bucket string.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  check(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = this.buckets.get(key) ?? [];
    const kept = prev.filter((ts) => ts > cutoff);
    if (kept.length >= maxRequests) {
      this.buckets.set(key, kept);
      return false;
    }
    kept.push(now);
    this.buckets.set(key, kept);
    // Occasional prune to avoid unbounded growth
    if (this.buckets.size > 2000) {
      for (const [k, list] of this.buckets.entries()) {
        if (list.length === 0 || (list[list.length - 1] ?? 0) <= cutoff) {
          this.buckets.delete(k);
        }
      }
    }
    return true;
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}
