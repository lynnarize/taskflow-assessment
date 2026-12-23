import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuthUser } from '../auth/jwt-auth.guard';
import { UserRole } from '../users/user.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { TrackingEvent, TrackingEventDocument } from './event.schema';

@Injectable()
export class EventsService {
  constructor(
    @InjectModel(TrackingEvent.name)
    private readonly eventModel: Model<TrackingEventDocument>,
  ) {}

  async track(
    dto: CreateEventDto,
    user: AuthUser | undefined,
    userAgent: string,
  ) {
    const created = await this.eventModel.create({
      eventName: dto.eventName.trim(),
      path: dto.path.trim(),
      metadata: dto.metadata ?? {},
      userId: user?.id ?? null,
      userEmail: user?.email ?? null,
      userRole: user?.role ?? null,
      userAgent,
    });

    return created;
  }

  async findAll(query: QueryEventsDto, currentUser: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const filter: Record<string, any> = {};

    // Role-based scoping: ADMIN views all events; MEMBER views only their own events
    if (currentUser.role !== UserRole.ADMIN) {
      filter.userId = currentUser.id;
    }

    if (query.eventName && query.eventName.trim().length > 0) {
      filter.eventName = query.eventName.trim();
    }

    const [items, total, summary] = await Promise.all([
      this.eventModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.eventModel.countDocuments(filter).exec(),
      this.eventModel
        .aggregate([
          { $match: filter },
          { $group: { _id: '$eventName', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .exec(),
    ]);

    return {
      scope: currentUser.role === UserRole.ADMIN ? 'ALL_USERS' : 'OWN_EVENTS',
      data: items,
      summary: summary.map((row) => ({
        eventName: row._id,
        count: row.count,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
