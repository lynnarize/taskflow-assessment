export type UserRole = 'ADMIN' | 'MEMBER';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface Comment {
  id: number;
  content: string;
  taskId: number;
  authorId: number;
  author: User;
  createdAt: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeId: number | null;
  assignee: User | null;
  createdById: number;
  createdBy: User;
  comments?: Comment[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface TrackingEventItem {
  _id: string;
  eventName: string;
  userId: number | null;
  userEmail: string | null;
  userRole: string | null;
  path: string;
  metadata: Record<string, unknown>;
  userAgent: string;
  createdAt: string;
}

export interface EventsResponse extends PaginatedResponse<TrackingEventItem> {
  scope: 'ALL_USERS' | 'OWN_EVENTS';
  summary: { eventName: string; count: number }[];
}
