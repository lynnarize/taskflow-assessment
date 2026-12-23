import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/jwt-auth.guard';
import { Task } from '../tasks/task.entity';
import { UserRole } from '../users/user.entity';
import { Comment } from './comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentsRepo: Repository<Comment>,
    @InjectRepository(Task)
    private readonly tasksRepo: Repository<Task>,
  ) {}

  async findByTask(taskId: number, page = 1, limit = 20) {
    const taskExists = await this.tasksRepo.exist({ where: { id: taskId } });
    if (!taskExists) {
      throw new NotFoundException(`Task #${taskId} not found`);
    }

    const [items, total] = await this.commentsRepo.findAndCount({
      where: { taskId },
      relations: ['author'],
      order: { createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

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

  async create(taskId: number, dto: CreateCommentDto, currentUser: AuthUser) {
    const taskExists = await this.tasksRepo.exist({ where: { id: taskId } });
    if (!taskExists) {
      throw new NotFoundException(`Task #${taskId} not found`);
    }

    const comment = this.commentsRepo.create({
      content: dto.content.trim(),
      taskId,
      authorId: currentUser.id,
    });

    const saved = await this.commentsRepo.save(comment);
    return this.commentsRepo.findOne({
      where: { id: saved.id },
      relations: ['author'],
    });
  }

  async remove(taskId: number, commentId: number, currentUser: AuthUser) {
    const comment = await this.commentsRepo.findOne({
      where: { id: commentId, taskId },
    });

    if (!comment) {
      throw new NotFoundException(`Comment #${commentId} not found`);
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    const isAuthor = comment.authorId === currentUser.id;

    if (!isAdmin && !isAuthor) {
      throw new ForbiddenException(
        'Only an ADMIN or the comment author can delete this comment',
      );
    }

    await this.commentsRepo.remove(comment);
    return { deleted: true, id: commentId };
  }
}
