# TaskFlow REST API Documentation

Base URL: `http://localhost:4000/api`  
Interactive Swagger UI: `http://localhost:4000/api/docs`

Protected endpoints require the header:

```http
Authorization: Bearer <accessToken>
```

---

## Auth

### `POST /api/auth/register`
Creates a new `MEMBER` user and returns a JWT token.

**Request Body**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "password123"
}
```

**Response (`201 Created`)**
```json
{
  "accessToken": "<jwt>",
  "user": {
    "id": 3,
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "MEMBER"
  }
}
```

### `POST /api/auth/login`
Authenticates an existing user.

**Request Body**
```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

### `GET /api/auth/me` (Auth Required)
Returns the currently authenticated user profile from the JWT payload.

---

## Users

### `GET /api/users` (Auth Required)
Lists all users (`id`, `name`, `email`, `role`, `createdAt`) for populating task assignee selectors.

---

## Tasks

### `GET /api/tasks` (Auth Required)
Returns paginated tasks with optional filtering, searching, and sorting.

**Query Parameters**

| Param       | Type   | Default     | Values / Notes                                          |
| ----------- | ------ | ----------- | ------------------------------------------------------- |
| `page`      | number | `1`         | Page number (`>= 1`)                                    |
| `limit`     | number | `10`        | Items per page (`1`–`50`)                               |
| `status`    | string | —           | `TODO`, `IN_PROGRESS`, `DONE`                           |
| `priority`  | string | —           | `LOW`, `MEDIUM`, `HIGH`                                 |
| `assigneeId`| number | —           | Filter by assigned user ID                              |
| `search`    | string | —           | Case-insensitive search on `title` and `description`    |
| `sortBy`    | string | `createdAt` | `createdAt`, `dueDate`, `title`, `priority`, `status`   |
| `sortOrder` | string | `DESC`      | `ASC`, `DESC`                                           |

### `GET /api/tasks/:id` (Auth Required)
Returns a single task with its `assignee`, `createdBy`, and `comments` (including each comment's `author`).

### `POST /api/tasks` (Auth Required)
Creates a new task. Defaults `assigneeId` to the current user if omitted.

**Request Body**
```json
{
  "title": "Add task search",
  "description": "Filter by keyword on title and description",
  "status": "TODO",
  "priority": "HIGH",
  "dueDate": "2026-12-30",
  "assigneeId": 2
}
```

### `PATCH /api/tasks/:id` (Auth Required)
Updates any subset of task fields. Allowed for `ADMIN`, task creator, or task assignee (`403 Forbidden` otherwise).

### `DELETE /api/tasks/:id` (Auth Required)
Deletes a task and its comments (`ON DELETE CASCADE`). Allowed for `ADMIN` or task creator (`403 Forbidden` otherwise).

---

## Comments

### `GET /api/tasks/:taskId/comments` (Auth Required)
Lists paginated comments for a task (`?page=1&limit=20`).

### `POST /api/tasks/:taskId/comments` (Auth Required)
Adds a comment to a task.

**Request Body**
```json
{
  "content": "Ready for QA review."
}
```

### `DELETE /api/tasks/:taskId/comments/:commentId` (Auth Required)
Deletes a comment. Allowed for `ADMIN` or comment author (`403 Forbidden` otherwise).

---

## Website Event Tracking (MongoDB)

### `POST /api/events` (Optional Auth)
Stores a website tracking event in MongoDB. Attaches `userId`, `userEmail`, and `userRole` automatically if a valid Bearer token is provided.

**Request Body**
```json
{
  "eventName": "task_created",
  "path": "/tasks",
  "metadata": {
    "taskId": 4,
    "priority": "HIGH"
  }
}
```

### `GET /api/events` (Auth Required)
Lists recent events and event counts grouped by `eventName`.
- `ADMIN` receives events across all users (`scope: "ALL_USERS"`).
- `MEMBER` receives only their own events (`scope: "OWN_EVENTS"`).

**Query Parameters**: `page`, `limit`, `eventName`
