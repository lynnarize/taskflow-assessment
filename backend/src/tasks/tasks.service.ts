import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/jwt-auth.guard';
import { UserRole } from '../users/user.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task, TaskPriority, TaskStatus } from './task.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly tasksRepo: Repository<Task>,
  ) {}

  async findAll(query: QueryTasksDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'DESC';

    const qb = this.tasksRepo
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.createdBy', 'createdBy');

    if (query.status) {
      qb.andWhere('task.status = :status', { status: query.status });
    }

    if (query.priority) {
      qb.andWhere('task.priority = :priority', { priority: query.priority });
    }

    if (query.assigneeId) {
      qb.andWhere('task.assigneeId = :assigneeId', {
        assigneeId: query.assigneeId,
      });
    }

    if (query.search && query.search.trim().length > 0) {
      qb.andWhere(
        '(LOWER(task.title) LIKE :search OR LOWER(task.description) LIKE :search)',
        { search: `%${query.search.trim().toLowerCase()}%` },
      );
    }

    // Whitelisted sort columns prevent SQL injection
    const sortColumnMap: Record<string, string> = {
      createdAt: 'task.createdAt',
      dueDate: 'task.dueDate',
      title: 'task.title',
      priority: 'task.priority',
      status: 'task.status',
    };
    const orderColumn = sortColumnMap[sortBy] || 'task.createdAt';

    qb.orderBy(orderColumn, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: number) {
    const task = await this.tasksRepo.findOne({
      where: { id },
      relations: ['assignee', 'createdBy', 'comments', 'comments.author'],
      order: {
        comments: { createdAt: 'ASC' },
      },
    });

    if (!task) {
      throw new NotFoundException(`Task #${id} not found`);
    }

    return task;
  }

  async create(dto: CreateTaskDto, currentUser: AuthUser) {
    const task = this.tasksRepo.create({
      title: dto.title.trim(),
      description: dto.description?.trim() ?? '',
      status: dto.status ?? TaskStatus.TODO,
      priority: dto.priority ?? TaskPriority.MEDIUM,
      dueDate: dto.dueDate ?? null,
      assigneeId: dto.assigneeId ?? currentUser.id,
      createdById: currentUser.id,
    });

    const saved = await this.tasksRepo.save(task);
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateTaskDto, currentUser: AuthUser) {
    const task = await this.tasksRepo.findOne({ where: { id } });
    if (!task) {
      throw new NotFoundException(`Task #${id} not found`);
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    const isOwnerOrAssignee =
      task.createdById === currentUser.id || task.assigneeId === currentUser.id;

    if (!isAdmin && !isOwnerOrAssignee) {
      throw new ForbiddenException(
        'Only an ADMIN, the creator, or the assignee can update this task',
      );
    }

    if (dto.title !== undefined) task.title = dto.title.trim();
    if (dto.description !== undefined) task.description = dto.description.trim();
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.dueDate !== undefined) task.dueDate = dto.dueDate;
    if (dto.assigneeId !== undefined) task.assigneeId = dto.assigneeId;

    await this.tasksRepo.save(task);
    return this.findOne(id);
  }

  async remove(id: number, currentUser: AuthUser) {
    const task = await this.tasksRepo.findOne({ where: { id } });
    if (!task) {
      throw new NotFoundException(`Task #${id} not found`);
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    const isCreator = task.createdById === currentUser.id;

    if (!isAdmin && !isCreator) {
      throw new ForbiddenException(
        'Only an ADMIN or the task creator can delete this task',
      );
    }

    await this.tasksRepo.remove(task);
    return { deleted: true, id };
  }
}
