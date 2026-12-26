import {
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X
} from "lucide-react";
import React, { useEffect, useState } from "react";

export type StudioRole = "admin" | "developer" | "viewer";

export interface AuthUserDto {
  id: string;
  username: string;
  displayName: string;
  role: StudioRole;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface AuthStatusDto {
  setupRequired: boolean;
  allowRegistration: boolean;
  defaultRegisterRole: "viewer" | "developer";
  user: AuthUserDto | null;
  isTokenAdmin: boolean;
}

export interface AuditLogDto {
  id: number;
  actorId: string | null;
  actorUsername: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export const ROLE_LABELS: Record<StudioRole, string> = {
  admin: "管理员",
  developer: "开发者",
  viewer: "访客"
};

export function AuthModal({
  status,
  initialMessage,
  onClose,
  onAuthenticated,
  onLogout,
  onOpenAdmin
}: {
  status: AuthStatusDto;
  initialMessage?: string | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUserDto) => Promise<void> | void;
  onLogout: () => Promise<void> | void;
  onOpenAdmin: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register">(
    status.allowRegistration ? "login" : "login"
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialMessage ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setError(initialMessage ?? null);
  }, [initialMessage]);

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const endpoint = status.setupRequired
        ? "./api/auth/bootstrap"
        : mode === "register"
          ? "./api/auth/register"
          : "./api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          status.setupRequired || mode === "register"
            ? { username, displayName, password }
            : { username, password }
        )
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AuthUserDto;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.user) {
        setError(data.error ?? `请求失败 (HTTP ${res.status})`);
        return;
      }
      await onAuthenticated(data.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络请求失败");
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("./api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "修改密码失败");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setNotice("密码已更新，其他设备的会话已自动注销。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络请求失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div className="drawer-title-group">
            <div className="specimen-index">
              <span className="idx-dot" aria-hidden="true" />
              {status.user
                ? "当前账号与权限"
                : status.setupRequired
                  ? "首次安全初始化"
                  : "开发者账号登录"}
            </div>
            <h3>
              {status.user
                ? status.user.displayName
                : status.setupRequired
                  ? "创建管理员账号"
                  : mode === "register"
                    ? "注册协作者账号"
                    : "登录 Codex Omni Studio"}
            </h3>
          </div>
          <button type="button" className="btn-hairline sm icon-only" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        {status.user ? (
          <div className="auth-account-body">
            <div className="auth-profile-row">
              <div>
                <strong>{status.user.displayName}</strong>
                <div className="auth-muted">@{status.user.username}</div>
              </div>
              <span className={`role-badge role-${status.user.role}`}>
                <ShieldCheck size={12} />
                {ROLE_LABELS[status.user.role]}
              </span>
            </div>

            <div className="auth-perm-summary">
              {status.user.role === "admin"
                ? "拥有完整权限：可管理用户与 RBAC、操作所有工程与 official.* 官方包、执行热推与审计查看。"
                : status.user.role === "developer"
                  ? "拥有开发权限：可新建/派生/编辑/热推自己的工程，并向广场发布与维护自己的插件（不可改动 official.* 与他人包）。"
                  : "当前为只读访客：可自由浏览广场、查看规范与下载包，如需开发请让管理员升级为「开发者」。"}
            </div>

            {status.user.role === "admin" ? (
              <button
                type="button"
                className="btn-obsidian sm"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
              >
                <Users size={14} />
                <span>管理用户与 RBAC 权限</span>
              </button>
            ) : null}

            <form className="auth-form" onSubmit={handleChangePassword}>
              <div className="auth-sec-title">
                <KeyRound size={13} />
                <span>修改密码</span>
              </div>
              <input
                type="password"
                placeholder="当前密码"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <input
                type="password"
                placeholder="新密码（至少 8 位）"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
              {error ? <div className="auth-error">{error}</div> : null}
              {notice ? <div className="auth-notice">{notice}</div> : null}
              <div className="auth-actions">
                <button type="submit" className="btn-hairline sm" disabled={busy}>
                  {busy ? "提交中..." : "更新密码"}
                </button>
                <button
                  type="button"
                  className="btn-hairline sm danger-ghost"
                  onClick={() => void onLogout()}
                >
                  <LogOut size={13} />
                  <span>退出登录</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmitAuth}>
            <p className="auth-perm-summary">
              {status.setupRequired
                ? "检测到尚未配置任何账号。请先创建首个管理员账号，后续所有插件开发、上架与热推操作均受 RBAC 权限保护。"
                : "插件广场免登录自由浏览；新建/保存/编译工程、热推到真机及上架发布需要登录。"}
            </p>

            {!status.setupRequired && status.allowRegistration ? (
              <div className="auth-tab-switch" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  className={mode === "login" ? "active" : ""}
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                >
                  登录
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  className={mode === "register" ? "active" : ""}
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                >
                  注册（默认 {ROLE_LABELS[status.defaultRegisterRole]}）
                </button>
              </div>
            ) : null}

            <input
              type="text"
              placeholder="用户名（字母开头，3-32 位小写字母/数字）"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
            {status.setupRequired || mode === "register" ? (
              <input
                type="text"
                placeholder="显示名称（如 团队昵称）"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
              />
            ) : null}
            <input
              type="password"
              placeholder={status.setupRequired || mode === "register" ? "设置密码（至少 8 位）" : "密码"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={status.setupRequired || mode === "register" ? 8 : 1}
              autoComplete={status.setupRequired || mode === "register" ? "new-password" : "current-password"}
            />

            {error ? <div className="auth-error">{error}</div> : null}

            <div className="auth-actions">
              <button type="submit" className="btn-obsidian sm" disabled={busy}>
                {busy
                  ? "处理中..."
                  : status.setupRequired
                    ? "初始化并登录"
                    : mode === "register"
                      ? "注册并登录"
                      : "登录"}
              </button>
              <button type="button" className="btn-hairline sm" onClick={onClose}>
                先逛广场
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function AdminRbacModal({
  currentUserId,
  onClose,
  onSettingsChanged,
  onToast
}: {
  currentUserId: string;
  onClose: () => void;
  onSettingsChanged: () => Promise<void> | void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<"users" | "settings" | "audit">("users");
  const [users, setUsers] = useState<AuthUserDto[]>([]);
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [allowReg, setAllowReg] = useState(false);
  const [defaultRole, setDefaultRole] = useState<"viewer" | "developer">("viewer");
  const [newUsername, setNewUsername] = useState("");
  const [newDisplay, setNewDisplay] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<StudioRole>("developer");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = async () => {
    setErr(null);
    const [uRes, sRes, lRes] = await Promise.all([
      fetch("./api/admin/users", { credentials: "include" }),
      fetch("./api/admin/settings", { credentials: "include" }),
      fetch("./api/admin/audit-logs?limit=80", { credentials: "include" })
    ]);
    if (uRes.ok) {
      const d = (await uRes.json()) as { users?: AuthUserDto[] };
      setUsers(d.users ?? []);
    } else {
      setErr("无法读取用户列表，请确认拥有管理员权限");
    }
    if (sRes.ok) {
      const d = (await sRes.json()) as {
        settings?: { allowRegistration: boolean; defaultRegisterRole: "viewer" | "developer" };
      };
      if (d.settings) {
        setAllowReg(d.settings.allowRegistration);
        setDefaultRole(d.settings.defaultRegisterRole);
      }
    }
    if (lRes.ok) {
      const d = (await lRes.json()) as { logs?: AuditLogDto[] };
      setLogs(d.logs ?? []);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("./api/admin/users", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          displayName: newDisplay,
          password: newPassword,
          role: newRole
        })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? "创建用户失败");
        return;
      }
      setNewUsername("");
      setNewDisplay("");
      setNewPassword("");
      onToast("已创建协作者账号");
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: { role?: StudioRole; disabled?: boolean; password?: string }
  ) => {
    setErr(null);
    const res = await fetch(`./api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch)
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErr(data.error ?? "更新失败");
      return;
    }
    onToast("已更新用户权限");
    await loadAll();
  };

  const handleDeleteUser = async (u: AuthUserDto) => {
    if (!window.confirm(`确定删除账号 @${u.username} 吗？`)) return;
    setErr(null);
    const res = await fetch(`./api/admin/users/${encodeURIComponent(u.id)}`, {
      method: "DELETE",
      credentials: "include"
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErr(data.error ?? "删除失败");
      return;
    }
    onToast(`已删除账号 @${u.username}`);
    await loadAll();
  };

  const handleSaveSettings = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("./api/admin/settings", {
        method: "PUT",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allowRegistration: allowReg, defaultRegisterRole: defaultRole })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? "保存设置失败");
        return;
      }
      await onSettingsChanged();
      onToast("已保存注册与权限策略");
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card admin-rbac-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div className="drawer-title-group">
            <div className="specimen-index">
              <span className="idx-dot" aria-hidden="true" />
              RBAC 访问控制
            </div>
            <h3>用户、权限与操作审计</h3>
          </div>
          <button type="button" className="btn-hairline sm icon-only" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="auth-tab-switch" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "users"}
            className={tab === "users" ? "active" : ""}
            onClick={() => setTab("users")}
          >
            成员管理 ({users.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "settings"}
            className={tab === "settings" ? "active" : ""}
            onClick={() => setTab("settings")}
          >
            注册策略
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "audit"}
            className={tab === "audit" ? "active" : ""}
            onClick={() => setTab("audit")}
          >
            安全审计 ({logs.length})
          </button>
        </div>

        {err ? <div className="auth-error">{err}</div> : null}

        {tab === "users" ? (
          <div className="admin-section">
            <form className="admin-create-row" onSubmit={handleCreateUser}>
              <input
                type="text"
                placeholder="用户名 (如 alice)"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="昵称"
                value={newDisplay}
                onChange={(e) => setNewDisplay(e.target.value)}
              />
              <input
                type="password"
                placeholder="初始密码 (≥8位)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
              />
              <select
                className="studio-select"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StudioRole)}
              >
                <option value="developer">开发者</option>
                <option value="viewer">访客</option>
                <option value="admin">管理员</option>
              </select>
              <button type="submit" className="btn-obsidian sm" disabled={busy}>
                <Plus size={14} />
                <span>添加成员</span>
              </button>
            </form>

            <div className="admin-user-list">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <div key={u.id} className={`admin-user-row ${u.disabled ? "is-disabled" : ""}`}>
                    <div className="admin-user-info">
                      <strong>
                        {u.displayName} {isSelf ? <span className="auth-muted">(你)</span> : null}
                      </strong>
                      <div className="auth-muted">
                        @{u.username} · {u.disabled ? "已禁用" : "正常"} ·{" "}
                        {u.lastLoginAt ? `最近登录 ${u.lastLoginAt.slice(0, 16).replace("T", " ")}` : "尚未登录"}
                      </div>
                    </div>
                    <div className="admin-user-actions">
                      <select
                        className="studio-select"
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          void handleUpdateUser(u.id, { role: e.target.value as StudioRole })
                        }
                      >
                        <option value="admin">管理员</option>
                        <option value="developer">开发者</option>
                        <option value="viewer">访客</option>
                      </select>
                      <button
                        type="button"
                        className="btn-hairline sm icon-only"
                        title="重置密码"
                        onClick={() => {
                          const pw = window.prompt(`为 @${u.username} 设置新密码（至少 8 位）：`);
                          if (pw && pw.length >= 8) {
                            void handleUpdateUser(u.id, { password: pw });
                          } else if (pw) {
                            onToast("密码长度至少 8 位");
                          }
                        }}
                      >
                        <KeyRound size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-hairline sm icon-only"
                        disabled={isSelf}
                        title={u.disabled ? "启用账号" : "禁用账号"}
                        onClick={() => void handleUpdateUser(u.id, { disabled: !u.disabled })}
                      >
                        {u.disabled ? <UserCheck size={13} /> : <UserX size={13} />}
                      </button>
                      <button
                        type="button"
                        className="btn-hairline sm icon-only danger-ghost"
                        disabled={isSelf}
                        title="删除账号"
                        onClick={() => void handleDeleteUser(u)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {tab === "settings" ? (
          <div className="admin-section">
            <label className="admin-toggle-row">
              <div>
                <strong>允许开放自助注册</strong>
                <div className="auth-muted">
                  关闭时仅管理员可在「成员管理」创建账号；建议对外公网部署时保持关闭。
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowReg}
                onChange={(e) => setAllowReg(e.target.checked)}
              />
            </label>
            <div className="admin-toggle-row">
              <div>
                <strong>新注册用户的默认角色</strong>
                <div className="auth-muted">
                  选「访客」可先审后提权；选「开发者」即可立即创建/推送/发布自己的插件。
                </div>
              </div>
              <select
                className="studio-select"
                value={defaultRole}
                onChange={(e) => setDefaultRole(e.target.value as "viewer" | "developer")}
              >
                <option value="viewer">访客（只读）</option>
                <option value="developer">开发者</option>
              </select>
            </div>
            <div className="auth-actions">
              <button type="button" className="btn-obsidian sm" disabled={busy} onClick={() => void handleSaveSettings()}>
                保存策略
              </button>
            </div>
          </div>
        ) : null}

        {tab === "audit" ? (
          <div className="admin-audit-list">
            {logs.length === 0 ? (
              <div className="auth-muted">暂无审计记录</div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="admin-audit-row">
                  <span className="audit-time">{log.createdAt.slice(5, 19).replace("T", " ")}</span>
                  <span className="audit-actor">@{log.actorUsername}</span>
                  <code className="audit-action">{log.action}</code>
                  <span className="audit-target">{log.target}</span>
                  {log.detail ? <span className="auth-muted">{log.detail}</span> : null}
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
