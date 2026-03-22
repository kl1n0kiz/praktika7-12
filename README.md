# Практические занятия 7–12: Фронтенд и бэкенд разработка

## Что реализовано

- Практика 7 — Регистрация с хешированием паролей (bcrypt + соль)
- Практика 8 — JWT-токены, защищённые маршруты, `GET /api/auth/me`
- Практика 9 — Refresh-токены, ротация, `POST /api/auth/refresh`
- Практика 10 — Фронтенд на React + автообновление токенов через interceptor
- Практика 11 — RBAC (роли: user, seller, admin), защита маршрутов по роли
- Практика 12 — Финальное приложение, README, тестирование

---

## Стек

- Backend: Node.js, Express, bcrypt, jsonwebtoken, cors
- Frontend: React (Vite), fetch API

---

## Запуск

### 1. Бэкенд

```bash
cd backend
npm install
node index.js
```

Сервер запустится на http://localhost:3000

### 2. Фронтенд

```bash
cd frontend
npm install
npm run dev
```

Фронтенд запустится на http://localhost:5173

---

## API Маршруты

| Маршрут | Метод | Доступ | Описание |
|---|---|---|---|
| /api/auth/register | POST | Гость | Регистрация |
| /api/auth/login | POST | Гость | Вход в систему |
| /api/auth/refresh | POST | Гость | Обновление токенов |
| /api/auth/me | GET | Пользователь+ | Текущий пользователь |
| /api/users | GET | Администратор | Список пользователей |
| /api/users/:id | GET | Администратор | Пользователь по id |
| /api/users/:id | PUT | Администратор | Обновить пользователя |
| /api/users/:id | DELETE | Администратор | Заблокировать пользователя |
| /api/products | POST | Продавец/Админ | Создать товар |
| /api/products | GET | Пользователь+ | Список товаров |
| /api/products/:id | GET | Пользователь+ | Товар по id |
| /api/products/:id | PUT | Продавец/Админ | Обновить товар |
| /api/products/:id | DELETE | Администратор | Удалить товар |

---

## Роли

- **user** — просмотр товаров, профиль
- **seller** — всё что user + создание и редактирование товаров
- **admin** — всё что seller + удаление товаров + управление пользователями

---

## Сущности

### Пользователь
- id, email, first_name, last_name, password (хеш bcrypt), role, blocked

### Товар
- id, title, category, description, price
