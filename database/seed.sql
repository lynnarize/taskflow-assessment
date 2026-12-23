-- =============================================================================
-- TaskFlow - Sample SQL Seed Data
-- Note: For ready-to-login demo users with bcrypt password hashes, run:
--   cd backend && npm run seed
-- That script seeds BOTH PostgreSQL (users, tasks, comments) and MongoDB (events).
--
-- Password for both seeded demo accounts below is: "password123"
-- =============================================================================

INSERT INTO users (name, email, password_hash, role)
VALUES
  ('Admin User', 'admin@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ADMIN'),
  ('Alex Member', 'member@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'MEMBER')
ON CONFLICT (email) DO NOTHING;

INSERT INTO tasks (title, description, status, priority, due_date, assignee_id, created_by_id)
SELECT
  'Set up PostgreSQL and MongoDB databases',
  'Configure Docker Compose with PostgreSQL for relational data and MongoDB for event logs.',
  'DONE',
  'HIGH',
  CURRENT_DATE + INTERVAL '1 day',
  (SELECT id FROM users WHERE email = 'admin@example.com'),
  (SELECT id FROM users WHERE email = 'admin@example.com')
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Set up PostgreSQL and MongoDB databases');

INSERT INTO tasks (title, description, status, priority, due_date, assignee_id, created_by_id)
SELECT
  'Implement JWT login and role-based access',
  'Allow users to sign up, log in, and restrict delete/admin routes by role.',
  'IN_PROGRESS',
  'HIGH',
  CURRENT_DATE + INTERVAL '3 days',
  (SELECT id FROM users WHERE email = 'member@example.com'),
  (SELECT id FROM users WHERE email = 'admin@example.com')
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Implement JWT login and role-based access');

INSERT INTO tasks (title, description, status, priority, due_date, assignee_id, created_by_id)
SELECT
  'Build responsive task filters and search',
  'Add status filter, priority filter, search bar, and pagination on the Next.js dashboard.',
  'TODO',
  'MEDIUM',
  CURRENT_DATE + INTERVAL '5 days',
  (SELECT id FROM users WHERE email = 'member@example.com'),
  (SELECT id FROM users WHERE email = 'member@example.com')
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Build responsive task filters and search');

INSERT INTO comments (content, task_id, author_id)
SELECT
  'Database containers are up and schema migration ran cleanly.',
  (SELECT id FROM tasks WHERE title = 'Set up PostgreSQL and MongoDB databases' LIMIT 1),
  (SELECT id FROM users WHERE email = 'admin@example.com')
WHERE NOT EXISTS (SELECT 1 FROM comments);
