const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

const PORT = 3000;

// ─── Секреты и время жизни токенов ───────────────────────────────────────────
const ACCESS_SECRET = "access_secret_key_123";
const REFRESH_SECRET = "refresh_secret_key_456";
const ACCESS_EXPIRES_IN = "15m";
const REFRESH_EXPIRES_IN = "7d";

// ─── Хранилища в памяти ───────────────────────────────────────────────────────
// Пользователи: { id, email, first_name, last_name, passwordHash, role, blocked }
let users = [];
// Товары: { id, title, category, description, price }
let products = [];
// Refresh-токены
const refreshTokens = new Set();

// ─── Вспомогательные функции ──────────────────────────────────────────────────
function generateId() {
  return String(Date.now()) + String(Math.floor(Math.random() * 1000));
}

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    ACCESS_SECRET,
    { expiresIn: ACCESS_EXPIRES_IN }
  );
}

function generateRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );
}

// ─── Middleware: проверка JWT ──────────────────────────────────────────────────
function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  try {
    const payload = jwt.verify(token, ACCESS_SECRET);
    req.user = payload; // { sub, email, role, iat, exp }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// ─── Middleware: проверка роли ─────────────────────────────────────────────────
function roleMiddleware(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  AUTH ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// POST /api/auth/register — Регистрация (Гость)
app.post("/api/auth/register", async (req, res) => {
  const { email, first_name, last_name, password, role } = req.body;

  if (!email || !password || !first_name || !last_name) {
    return res.status(400).json({ error: "email, password, first_name, last_name are required" });
  }

  const exists = users.find((u) => u.email === email);
  if (exists) {
    return res.status(409).json({ error: "User with this email already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    id: generateId(),
    email,
    first_name,
    last_name,
    passwordHash,
    role: role || "user",
    blocked: false,
  };

  users.push(user);

  res.status(201).json({
    id: user.id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    role: user.role,
  });
});

// POST /api/auth/login — Вход (Гость)
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  if (user.blocked) {
    return res.status(403).json({ error: "User is blocked" });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  refreshTokens.add(refreshToken);

  res.json({ accessToken, refreshToken });
});

// POST /api/auth/refresh — Обновление токенов (Гость)
app.post("/api/auth/refresh", (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ error: "refreshToken is required" });
  }

  if (!refreshTokens.has(refreshToken)) {
    return res.status(401).json({ error: "Invalid refresh token" });
  }

  try {
    const payload = jwt.verify(refreshToken, REFRESH_SECRET);
    const user = users.find((u) => u.id === payload.sub);

    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    // Ротация: старый удаляем, новый создаём
    refreshTokens.delete(refreshToken);
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    refreshTokens.add(newRefreshToken);

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }
});

// GET /api/auth/me — Текущий пользователь (Пользователь+)
app.get("/api/auth/me", authMiddleware, (req, res) => {
  const user = users.find((u) => u.id === req.user.sub);
  if (!user) return res.status(404).json({ error: "User not found" });

  res.json({
    id: user.id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    role: user.role,
  });
});

// ══════════════════════════════════════════════════════════════════════════════
//  USERS ROUTES (Только Администратор)
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/users — Список пользователей
app.get(
  "/api/users",
  authMiddleware,
  roleMiddleware(["admin"]),
  (req, res) => {
    const result = users.map(({ passwordHash, ...u }) => u);
    res.json(result);
  }
);

// GET /api/users/:id — Пользователь по id
app.get(
  "/api/users/:id",
  authMiddleware,
  roleMiddleware(["admin"]),
  (req, res) => {
    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    const { passwordHash, ...result } = user;
    res.json(result);
  }
);

// PUT /api/users/:id — Обновить пользователя
app.put(
  "/api/users/:id",
  authMiddleware,
  roleMiddleware(["admin"]),
  (req, res) => {
    const idx = users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "User not found" });

    const { first_name, last_name, role } = req.body;
    if (first_name) users[idx].first_name = first_name;
    if (last_name) users[idx].last_name = last_name;
    if (role) users[idx].role = role;

    const { passwordHash, ...result } = users[idx];
    res.json(result);
  }
);

// DELETE /api/users/:id — Заблокировать пользователя
app.delete(
  "/api/users/:id",
  authMiddleware,
  roleMiddleware(["admin"]),
  (req, res) => {
    const idx = users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "User not found" });

    users[idx].blocked = true;
    res.json({ message: "User blocked", id: req.params.id });
  }
);

// ══════════════════════════════════════════════════════════════════════════════
//  PRODUCTS ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// POST /api/products — Создать товар (Продавец, Администратор)
app.post(
  "/api/products",
  authMiddleware,
  roleMiddleware(["seller", "admin"]),
  (req, res) => {
    const { title, category, description, price } = req.body;
    if (!title || !category || !description || price === undefined) {
      return res.status(400).json({ error: "title, category, description, price are required" });
    }

    const product = {
      id: generateId(),
      title,
      category,
      description,
      price: Number(price),
    };
    products.push(product);
    res.status(201).json(product);
  }
);

// GET /api/products — Список товаров (Пользователь+)
app.get(
  "/api/products",
  authMiddleware,
  roleMiddleware(["user", "seller", "admin"]),
  (req, res) => {
    res.json(products);
  }
);

// GET /api/products/:id — Товар по id (Пользователь+)
app.get(
  "/api/products/:id",
  authMiddleware,
  roleMiddleware(["user", "seller", "admin"]),
  (req, res) => {
    const product = products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  }
);

// PUT /api/products/:id — Обновить товар (Продавец, Администратор)
app.put(
  "/api/products/:id",
  authMiddleware,
  roleMiddleware(["seller", "admin"]),
  (req, res) => {
    const idx = products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Product not found" });

    const { title, category, description, price } = req.body;
    if (title) products[idx].title = title;
    if (category) products[idx].category = category;
    if (description) products[idx].description = description;
    if (price !== undefined) products[idx].price = Number(price);

    res.json(products[idx]);
  }
);

// DELETE /api/products/:id — Удалить товар (Администратор)
app.delete(
  "/api/products/:id",
  authMiddleware,
  roleMiddleware(["admin"]),
  (req, res) => {
    const idx = products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Product not found" });

    products.splice(idx, 1);
    res.json({ message: "Product deleted", id: req.params.id });
  }
);

// ─── Запуск сервера ───────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
  console.log("Роли: user | seller | admin");
  console.log("Тестовый admin: POST /api/auth/register с role: 'admin'");
});