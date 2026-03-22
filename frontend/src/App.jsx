import { useState, useEffect, createContext, useContext } from "react";

const BASE = "http://localhost:3000";

async function apiFetch(path, options = {}) {
  const accessToken = localStorage.getItem("accessToken");
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (accessToken) headers["Authorization"] = "Bearer " + accessToken;

  let res = await fetch(BASE + path, { ...options, headers });

  if (res.status === 401) {
    const refreshToken = localStorage.getItem("refreshToken");
    if (refreshToken) {
      const refreshRes = await fetch(BASE + "/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (refreshRes.ok) {
        const data = await refreshRes.json();
        localStorage.setItem("accessToken", data.accessToken);
        localStorage.setItem("refreshToken", data.refreshToken);
        headers["Authorization"] = "Bearer " + data.accessToken;
        res = await fetch(BASE + path, { ...options, headers });
      } else {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        window.location.reload();
        return;
      }
    }
  }

  return res;
}

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      apiFetch("/api/auth/me")
        .then((r) => (r && r.ok ? r.json() : null))
        .then((data) => { if (data) setUser(data); })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await fetch(BASE + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Ошибка входа");
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    const me = await (await apiFetch("/api/auth/me")).json();
    setUser(me);
    return me;
  };

  const register = async (form) => {
    const res = await fetch(BASE + "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Ошибка регистрации");
    return data;
  };

  const logout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, register, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

const useAuth = () => useContext(AuthContext);

const roleBadgeColor = { admin: "#7c3aed", seller: "#0891b2", user: "#6b7280" };

const s = {
  page: { maxWidth: 900, margin: "0 auto", padding: "20px", fontFamily: "sans-serif" },
  nav: { display: "flex", gap: 12, marginBottom: 24, borderBottom: "2px solid #ddd", paddingBottom: 12, flexWrap: "wrap", alignItems: "center" },
  btn: { padding: "8px 16px", borderRadius: 6, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14 },
  btnPrimary: { background: "#4f46e5", color: "#fff" },
  btnDanger: { background: "#ef4444", color: "#fff" },
  btnSuccess: { background: "#22c55e", color: "#fff" },
  btnGray: { background: "#e5e7eb", color: "#333" },
  input: { padding: "8px 12px", border: "1px solid #d1d5db", borderRadius: 6, width: "100%", fontSize: 14, boxSizing: "border-box" },
  label: { display: "block", marginBottom: 4, fontWeight: 600, fontSize: 13 },
  card: { border: "1px solid #e5e7eb", borderRadius: 8, padding: 16, marginBottom: 12, background: "#fff" },
  row: { display: "flex", gap: 12, marginBottom: 12 },
  badge: { display: "inline-block", padding: "2px 10px", borderRadius: 99, fontSize: 12, fontWeight: 700 },
  error: { color: "#ef4444", fontSize: 13, marginTop: 4 },
  h2: { marginBottom: 16, color: "#1f2937" },
  formGroup: { marginBottom: 12 },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { textAlign: "left", padding: "8px 12px", background: "#f3f4f6", borderBottom: "2px solid #e5e7eb" },
  td: { padding: "8px 12px", borderBottom: "1px solid #f3f4f6" },
};

function btnStyle(active) {
  return active
    ? { padding: "8px 16px", borderRadius: 6, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14, background: "#4f46e5", color: "#fff" }
    : { padding: "8px 16px", borderRadius: 6, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14, background: "#e5e7eb", color: "#333" };
}

function LoginPage({ onSwitch }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handle = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await login(form.email, form.password);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "80px auto" }}>
      <div style={s.card}>
        <h2 style={s.h2}>Вход в систему</h2>
        <form onSubmit={handle}>
          <div style={s.formGroup}>
            <label style={s.label}>Email</label>
            <input style={s.input} type="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Пароль</label>
            <input style={s.input} type="password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          {err && <p style={s.error}>{err}</p>}
          <button style={{ ...s.btn, ...s.btnPrimary, width: "100%" }} type="submit" disabled={loading}>
            {loading ? "Вход..." : "Войти"}
          </button>
        </form>
        <p style={{ marginTop: 12, fontSize: 13, color: "#6b7280" }}>
          Нет аккаунта?{" "}
          <span style={{ color: "#4f46e5", cursor: "pointer" }} onClick={onSwitch}>
            Зарегистрироваться
          </span>
        </p>
      </div>
    </div>
  );
}

function RegisterPage({ onSwitch }) {
  const { register } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", first_name: "", last_name: "", role: "user" });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);

  const handle = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await register(form);
      setOk(true);
    } catch (ex) {
      setErr(ex.message);
    }
  };

  if (ok) {
    return (
      <div style={{ maxWidth: 400, margin: "80px auto" }}>
        <div style={s.card}>
          <h2 style={s.h2}>Регистрация успешна!</h2>
          <button style={{ ...s.btn, ...s.btnPrimary }} onClick={onSwitch}>Войти</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 400, margin: "80px auto" }}>
      <div style={s.card}>
        <h2 style={s.h2}>Регистрация</h2>
        <form onSubmit={handle}>
          <div style={s.formGroup}>
            <label style={s.label}>Имя</label>
            <input style={s.input} type="text" value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Фамилия</label>
            <input style={s.input} type="text" value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Email</label>
            <input style={s.input} type="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Пароль</label>
            <input style={s.input} type="password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Роль</label>
            <select style={s.input} value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="user">Пользователь</option>
              <option value="seller">Продавец</option>
              <option value="admin">Администратор</option>
            </select>
          </div>
          {err && <p style={s.error}>{err}</p>}
          <button style={{ ...s.btn, ...s.btnPrimary, width: "100%" }} type="submit">
            Зарегистрироваться
          </button>
        </form>
        <p style={{ marginTop: 12, fontSize: 13, color: "#6b7280" }}>
          Уже есть аккаунт?{" "}
          <span style={{ color: "#4f46e5", cursor: "pointer" }} onClick={onSwitch}>Войти</span>
        </p>
      </div>
    </div>
  );
}

function ProductsPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: "", category: "", description: "", price: "" });
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [detail, setDetail] = useState(null);
  const [err, setErr] = useState("");

  const canManage = user && (user.role === "seller" || user.role === "admin");
  const canDelete = user && user.role === "admin";

  const load = () => {
    apiFetch("/api/products")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setProducts(d); })
      .catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setErr("");
    const res = await apiFetch("/api/products", {
      method: "POST",
      body: JSON.stringify({ ...form, price: Number(form.price) }),
    });
    const data = await res.json();
    if (!res.ok) return setErr(data.error);
    setForm({ title: "", category: "", description: "", price: "" });
    load();
  };

  const startEdit = (p) => { setEditId(p.id); setEditForm({ ...p }); };

  const saveEdit = async (id) => {
    await apiFetch("/api/products/" + id, { method: "PUT", body: JSON.stringify(editForm) });
    setEditId(null);
    load();
  };

  const del = async (id) => {
    if (!window.confirm("Удалить товар?")) return;
    await apiFetch("/api/products/" + id, { method: "DELETE" });
    load();
  };

  const showDetail = async (id) => {
    const res = await apiFetch("/api/products/" + id);
    const data = await res.json();
    setDetail(data);
  };

  return (
    <div>
      <h2 style={s.h2}>Товары</h2>

      {detail && (
        <div style={{ ...s.card, background: "#f0fdf4", marginBottom: 20 }}>
          <strong>Детали:</strong> {detail.title} | {detail.category} | {detail.description} | {detail.price}
          <button style={{ ...s.btn, ...s.btnGray, marginLeft: 12 }} onClick={() => setDetail(null)}>X</button>
        </div>
      )}

      {canManage && (
        <div style={s.card}>
          <h3 style={{ marginBottom: 12 }}>Добавить товар</h3>
          <form onSubmit={create}>
            <div style={s.row}>
              <div style={{ flex: 1 }}>
                <label style={s.label}>Название</label>
                <input style={s.input} placeholder="Название" value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div style={{ flex: 1 }}>
                <label style={s.label}>Категория</label>
                <input style={s.input} placeholder="Категория" value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })} required />
              </div>
            </div>
            <div style={s.row}>
              <div style={{ flex: 2 }}>
                <label style={s.label}>Описание</label>
                <input style={s.input} placeholder="Описание" value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} required />
              </div>
              <div style={{ flex: 1 }}>
                <label style={s.label}>Цена</label>
                <input style={s.input} type="number" placeholder="Цена" value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              </div>
            </div>
            {err && <p style={s.error}>{err}</p>}
            <button style={{ ...s.btn, ...s.btnSuccess }} type="submit">+ Добавить</button>
          </form>
        </div>
      )}

      {products.length === 0 && <p style={{ color: "#9ca3af" }}>Товаров пока нет</p>}

      {products.map((p) => (
        <div key={p.id} style={s.card}>
          {editId === p.id ? (
            <div>
              <div style={s.row}>
                <input style={s.input} placeholder="Название" value={editForm.title || ""}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
                <input style={s.input} placeholder="Категория" value={editForm.category || ""}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} />
                <input style={s.input} placeholder="Описание" value={editForm.description || ""}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                <input style={{ ...s.input, maxWidth: 100 }} type="number" value={editForm.price || ""}
                  onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} />
              </div>
              <button style={{ ...s.btn, ...s.btnPrimary }} onClick={() => saveEdit(p.id)}>Сохранить</button>
              <button style={{ ...s.btn, ...s.btnGray, marginLeft: 8 }} onClick={() => setEditId(null)}>Отмена</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1 }}>
                <strong>{p.title}</strong>
                <span style={{ color: "#6b7280", marginLeft: 8, fontSize: 13 }}>[{p.category}]</span>
                <p style={{ margin: "4px 0", fontSize: 13, color: "#374151" }}>{p.description}</p>
                <strong style={{ color: "#059669" }}>{p.price}</strong>
              </div>
              <button style={{ ...s.btn, ...s.btnGray }} onClick={() => showDetail(p.id)}>Детали</button>
              {canManage && (
                <button style={{ ...s.btn, ...s.btnPrimary }} onClick={() => startEdit(p)}>Изменить</button>
              )}
              {canDelete && (
                <button style={{ ...s.btn, ...s.btnDanger }} onClick={() => del(p.id)}>Удалить</button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function UsersPage() {
  const [users, setUsers] = useState([]);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const load = () => {
    apiFetch("/api/users")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setUsers(d); })
      .catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const startEdit = (u) => {
    setEditId(u.id);
    setEditForm({ first_name: u.first_name, last_name: u.last_name, role: u.role });
  };

  const saveEdit = async (id) => {
    await apiFetch("/api/users/" + id, { method: "PUT", body: JSON.stringify(editForm) });
    setEditId(null);
    load();
  };

  const block = async (id) => {
    if (!window.confirm("Заблокировать пользователя?")) return;
    await apiFetch("/api/users/" + id, { method: "DELETE" });
    load();
  };

  return (
    <div>
      <h2 style={s.h2}>Пользователи</h2>
      <table style={s.table}>
        <thead>
          <tr>
            <th style={s.th}>Email</th>
            <th style={s.th}>Имя</th>
            <th style={s.th}>Фамилия</th>
            <th style={s.th}>Роль</th>
            <th style={s.th}>Статус</th>
            <th style={s.th}>Действия</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td style={s.td}>{u.email}</td>
              {editId === u.id ? (
                <>
                  <td style={s.td}>
                    <input style={{ ...s.input, width: 100 }} value={editForm.first_name}
                      onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} />
                  </td>
                  <td style={s.td}>
                    <input style={{ ...s.input, width: 100 }} value={editForm.last_name}
                      onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} />
                  </td>
                  <td style={s.td}>
                    <select style={s.input} value={editForm.role}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                      <option value="user">user</option>
                      <option value="seller">seller</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td style={s.td}></td>
                  <td style={s.td}>
                    <button style={{ ...s.btn, ...s.btnPrimary, marginRight: 4 }} onClick={() => saveEdit(u.id)}>OK</button>
                    <button style={{ ...s.btn, ...s.btnGray }} onClick={() => setEditId(null)}>X</button>
                  </td>
                </>
              ) : (
                <>
                  <td style={s.td}>{u.first_name}</td>
                  <td style={s.td}>{u.last_name}</td>
                  <td style={s.td}>
                    <span style={{ ...s.badge, background: roleBadgeColor[u.role] || "#6b7280", color: "#fff" }}>
                      {u.role}
                    </span>
                  </td>
                  <td style={s.td}>
                    <span style={{ ...s.badge, background: u.blocked ? "#ef4444" : "#22c55e", color: "#fff" }}>
                      {u.blocked ? "Заблокирован" : "Активен"}
                    </span>
                  </td>
                  <td style={s.td}>
                    <button style={{ ...s.btn, ...s.btnPrimary, marginRight: 4 }} onClick={() => startEdit(u)}>Изменить</button>
                    {!u.blocked && (
                      <button style={{ ...s.btn, ...s.btnDanger }} onClick={() => block(u.id)}>Блок</button>
                    )}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div style={s.card}>
      <h2 style={s.h2}>Мой профиль</h2>
      <p><strong>Email:</strong> {user.email}</p>
      <p><strong>Имя:</strong> {user.first_name} {user.last_name}</p>
      <p>
        <strong>Роль:</strong>{" "}
        <span style={{ ...s.badge, background: roleBadgeColor[user.role] || "#6b7280", color: "#fff" }}>
          {user.role}
        </span>
      </p>
    </div>
  );
}

function AppInner() {
  const { user, logout, loading } = useAuth();
  const [page, setPage] = useState("products");
  const [authMode, setAuthMode] = useState("login");

  if (loading) return <div style={{ textAlign: "center", marginTop: 100 }}>Загрузка...</div>;

  if (!user) {
    if (authMode === "login") return <LoginPage onSwitch={() => setAuthMode("register")} />;
    return <RegisterPage onSwitch={() => setAuthMode("login")} />;
  }

  return (
    <div style={s.page}>
      <nav style={s.nav}>
        <strong style={{ fontSize: 18, color: "#4f46e5" }}>ShopApp</strong>
        <button style={btnStyle(page === "products")} onClick={() => setPage("products")}>Товары</button>
        <button style={btnStyle(page === "me")} onClick={() => setPage("me")}>Профиль</button>
        {user.role === "admin" && (
          <button style={btnStyle(page === "users")} onClick={() => setPage("users")}>Пользователи</button>
        )}
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ ...s.badge, background: roleBadgeColor[user.role] || "#6b7280", color: "#fff" }}>
            {user.role}
          </span>
          <span style={{ fontSize: 13 }}>{user.email}</span>
          <button style={{ ...s.btn, ...s.btnDanger }} onClick={logout}>Выйти</button>
        </div>
      </nav>

      {page === "products" && <ProductsPage />}
      {page === "me" && <MePage />}
      {page === "users" && user.role === "admin" && <UsersPage />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}