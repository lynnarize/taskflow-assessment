import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../auth/jwt-auth.guard';
import { UserRole } from '../users/user.entity';
import { TaskPriority, TaskStatus } from './task.entity';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let tasksService: TasksService;
  let mockTasksRepo: any;

  const adminUser: AuthUser = {
    id: 1,
    name: 'Admin',
    email: 'admin@example.com',
    role: UserRole.ADMIN,
  };

  const memberUser: AuthUser = {
    id: 2,
    name: 'Member',
    email: 'member@example.com',
    role: UserRole.MEMBER,
  };

  beforeEach(() => {
    mockTasksRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => data),
      save: jest.fn(),
      remove: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    tasksService = new TasksService(mockTasksRepo);
  });

  it('returns paginated tasks with filters applied', async () => {
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest
        .fn()
        .mockResolvedValue([[{ id: 1, title: 'Fix bug' }], 1]),
    };
    mockTasksRepo.createQueryBuilder.mockReturnValue(qb);

    const result = await tasksService.findAll({
      page: 1,
      limit: 10,
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      search: 'bug',
      sortBy: 'createdAt',
      sortOrder: 'DESC',
    });

    expect(result.data).toHaveLength(1);
    expect(result.meta).toEqual({
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    expect(qb.andWhere).toHaveBeenCalledTimes(3);
  });

  it('blocks a MEMBER from deleting another user task', async () => {
    mockTasksRepo.findOne.mockResolvedValue({
      id: 10,
      title: 'Admin task',
      createdById: adminUser.id,
      assigneeId: memberUser.id,
    });

    await expect(tasksService.remove(10, memberUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows an ADMIN to delete any task', async () => {
    const task = { id: 10, title: 'Member task', createdById: memberUser.id };
    mockTasksRepo.findOne.mockResolvedValue(task);
    mockTasksRepo.remove.mockResolvedValue(task);

    const result = await tasksService.remove(10, adminUser);

    expect(result).toEqual({ deleted: true, id: 10 });
    expect(mockTasksRepo.remove).toHaveBeenCalledWith(task);
  });

  it('throws NotFoundException when updating a missing task', async () => {
    mockTasksRepo.findOne.mockResolvedValue(null);

    await expect(
      tasksService.update(999, { status: TaskStatus.DONE }, adminUser),
    ).rejects.toThrow(NotFoundException);
  });
});
