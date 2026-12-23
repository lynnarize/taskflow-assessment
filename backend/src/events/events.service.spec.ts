import { AuthUser } from '../auth/jwt-auth.guard';
import { UserRole } from '../users/user.entity';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let eventsService: EventsService;
  let mockEventModel: any;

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
    mockEventModel = {
      create: jest.fn(),
      find: jest.fn(),
      countDocuments: jest.fn(),
      aggregate: jest.fn(),
    };

    eventsService = new EventsService(mockEventModel);
  });

  it('stores a tracking event with user context and metadata', async () => {
    mockEventModel.create.mockImplementation(async (doc: any) => ({
      _id: 'evt1',
      ...doc,
    }));

    const result = await eventsService.track(
      {
        eventName: 'task_created',
        path: '/tasks',
        metadata: { taskId: 5, priority: 'HIGH' },
      },
      memberUser,
      'Mozilla/5.0',
    );

    expect(mockEventModel.create).toHaveBeenCalledWith({
      eventName: 'task_created',
      path: '/tasks',
      metadata: { taskId: 5, priority: 'HIGH' },
      userId: 2,
      userEmail: 'member@example.com',
      userRole: UserRole.MEMBER,
      userAgent: 'Mozilla/5.0',
    });
    expect(result.eventName).toBe('task_created');
  });

  it('scopes events to the current user for MEMBER role', async () => {
    const queryChain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([{ eventName: 'page_view', userId: 2 }]),
    };
    mockEventModel.find.mockReturnValue(queryChain);
    mockEventModel.countDocuments.mockReturnValue({
      exec: jest.fn().mockResolvedValue(1),
    });
    mockEventModel.aggregate.mockReturnValue({
      exec: jest.fn().mockResolvedValue([{ _id: 'page_view', count: 1 }]),
    });

    const result = await eventsService.findAll({ page: 1, limit: 20 }, memberUser);

    expect(mockEventModel.find).toHaveBeenCalledWith({ userId: 2 });
    expect(result.scope).toBe('OWN_EVENTS');
    expect(result.summary).toEqual([{ eventName: 'page_view', count: 1 }]);
  });

  it('returns all users events for ADMIN role', async () => {
    const queryChain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };
    mockEventModel.find.mockReturnValue(queryChain);
    mockEventModel.countDocuments.mockReturnValue({
      exec: jest.fn().mockResolvedValue(0),
    });
    mockEventModel.aggregate.mockReturnValue({
      exec: jest.fn().mockResolvedValue([]),
    });

    const result = await eventsService.findAll({ page: 1, limit: 20 }, adminUser);

    expect(mockEventModel.find).toHaveBeenCalledWith({});
    expect(result.scope).toBe('ALL_USERS');
  });
});
