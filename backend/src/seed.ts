import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { DataSource } from 'typeorm';
import { Comment } from './comments/comment.entity';
import { TrackingEventSchema } from './events/event.schema';
import { Task, TaskPriority, TaskStatus } from './tasks/task.entity';
import { User, UserRole } from './users/user.entity';

async function seed() {
  // 1. Connect to PostgreSQL
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.POSTGRES_HOST || 'localhost',
    port: Number(process.env.POSTGRES_PORT || '5432'),
    username: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgrespassword',
    database: process.env.POSTGRES_DB || 'taskflow',
    entities: [User, Task, Comment],
    synchronize: true,
  });

  await dataSource.initialize();
  console.log('Connected to PostgreSQL');

  const usersRepo = dataSource.getRepository(User);
  const tasksRepo = dataSource.getRepository(Task);
  const commentsRepo = dataSource.getRepository(Comment);

  const passwordHash = await bcrypt.hash('password123', 10);

  let admin = await usersRepo.findOne({ where: { email: 'admin@example.com' } });
  if (!admin) {
    admin = await usersRepo.save(
      usersRepo.create({
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash,
        role: UserRole.ADMIN,
      }),
    );
  }

  let member = await usersRepo.findOne({ where: { email: 'member@example.com' } });
  if (!member) {
    member = await usersRepo.save(
      usersRepo.create({
        name: 'Alex Member',
        email: 'member@example.com',
        passwordHash,
        role: UserRole.MEMBER,
      }),
    );
  }

  const existingTasks = await tasksRepo.count();
  if (existingTasks === 0) {
    const task1 = await tasksRepo.save(
      tasksRepo.create({
        title: 'Set up PostgreSQL and MongoDB databases',
        description:
          'Configure Docker Compose with PostgreSQL for relational data and MongoDB for event logs.',
        status: TaskStatus.DONE,
        priority: TaskPriority.HIGH,
        dueDate: '2026-12-26',
        assigneeId: admin.id,
        createdById: admin.id,
      }),
    );

    const task2 = await tasksRepo.save(
      tasksRepo.create({
        title: 'Implement JWT login and role-based access',
        description:
          'Allow users to sign up, log in, and restrict delete/admin routes by role.',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.HIGH,
        dueDate: '2026-12-28',
        assigneeId: member.id,
        createdById: admin.id,
      }),
    );

    await tasksRepo.save(
      tasksRepo.create({
        title: 'Build responsive task filters and search',
        description:
          'Add status filter, priority filter, search bar, and pagination on the Next.js dashboard.',
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM,
        dueDate: '2026-12-30',
        assigneeId: member.id,
        createdById: member.id,
      }),
    );

    await tasksRepo.save(
      tasksRepo.create({
        title: 'Verify website event tracking dashboard',
        description:
          'Check that page views, task actions, and comments are stored in MongoDB and visible in /events.',
        status: TaskStatus.TODO,
        priority: TaskPriority.LOW,
        dueDate: '2027-01-02',
        assigneeId: admin.id,
        createdById: member.id,
      }),
    );

    await commentsRepo.save([
      commentsRepo.create({
        content: 'Database containers are up and schema migration ran cleanly.',
        taskId: task1.id,
        authorId: admin.id,
      }),
      commentsRepo.create({
        content: 'Auth guard and role guard are ready for testing.',
        taskId: task2.id,
        authorId: member.id,
      }),
    ]);

    console.log('Seeded PostgreSQL users, tasks, and comments');
  } else {
    console.log('PostgreSQL tasks already exist, skipping task seed');
  }

  // 2. Connect to MongoDB
  const mongoUri =
    process.env.MONGO_URI || 'mongodb://localhost:27017/taskflow_events';
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  const EventModel = mongoose.model('TrackingEvent', TrackingEventSchema);
  const existingEvents = await EventModel.countDocuments();

  if (existingEvents === 0) {
    await EventModel.insertMany([
      {
        eventName: 'user_login',
        userId: admin.id,
        userEmail: admin.email,
        userRole: admin.role,
        path: '/login',
        metadata: { role: admin.role },
        userAgent: 'SeedScript/1.0',
      },
      {
        eventName: 'page_view',
        userId: admin.id,
        userEmail: admin.email,
        userRole: admin.role,
        path: '/tasks',
        metadata: { section: 'dashboard' },
        userAgent: 'SeedScript/1.0',
      },
      {
        eventName: 'task_created',
        userId: member.id,
        userEmail: member.email,
        userRole: member.role,
        path: '/tasks',
        metadata: { priority: 'MEDIUM' },
        userAgent: 'SeedScript/1.0',
      },
    ]);
    console.log('Seeded MongoDB sample tracking events');
  } else {
    console.log('MongoDB events already exist, skipping event seed');
  }

  await mongoose.disconnect();
  await dataSource.destroy();
  console.log('Seed completed successfully.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
