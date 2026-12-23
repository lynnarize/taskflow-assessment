import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UserRole } from '../users/user.entity';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let authService: AuthService;
  let mockUsersRepo: any;
  let mockJwtService: any;

  beforeEach(() => {
    mockUsersRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => data),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    mockJwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };

    authService = new AuthService(
      mockUsersRepo,
      mockJwtService as unknown as JwtService,
    );
  });

  it('registers a new user as MEMBER with a hashed password', async () => {
    mockUsersRepo.findOne.mockResolvedValue(null);
    mockUsersRepo.save.mockImplementation(async (user: any) => ({
      id: 1,
      ...user,
    }));

    const result = await authService.register({
      name: 'Jane Doe',
      email: 'JANE@Example.com',
      password: 'password123',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user).toEqual({
      id: 1,
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: UserRole.MEMBER,
    });
    expect(mockUsersRepo.save).toHaveBeenCalledTimes(1);
    const savedArg = mockUsersRepo.save.mock.calls[0][0];
    expect(savedArg.passwordHash).not.toBe('password123');
    expect(await bcrypt.compare('password123', savedArg.passwordHash)).toBe(
      true,
    );
  });

  it('throws ConflictException when registering a duplicate email', async () => {
    mockUsersRepo.findOne.mockResolvedValue({ id: 1, email: 'jane@example.com' });

    await expect(
      authService.register({
        name: 'Jane',
        email: 'jane@example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in a user with valid credentials', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);
    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 2,
        name: 'Admin User',
        email: 'admin@example.com',
        role: UserRole.ADMIN,
        passwordHash,
      }),
    };
    mockUsersRepo.createQueryBuilder.mockReturnValue(qb);

    const result = await authService.login({
      email: 'admin@example.com',
      password: 'password123',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.role).toBe(UserRole.ADMIN);
  });

  it('throws UnauthorizedException for wrong password', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 2,
        email: 'admin@example.com',
        passwordHash,
      }),
    };
    mockUsersRepo.createQueryBuilder.mockReturnValue(qb);

    await expect(
      authService.login({
        email: 'admin@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
