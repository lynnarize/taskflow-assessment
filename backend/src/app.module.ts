import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { CommentsModule } from './comments/comments.module';
import { EventsModule } from './events/events.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // Load environment variables from backend/.env
    ConfigModule.forRoot({ isGlobal: true }),

    // 1. SQL Database (PostgreSQL) for structured, relational data: Users, Tasks, Comments
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: Number(config.get<string>('POSTGRES_PORT', '5432')),
        username: config.get<string>('POSTGRES_USER', 'postgres'),
        password: config.get<string>('POSTGRES_PASSWORD', 'postgrespassword'),
        database: config.get<string>('POSTGRES_DB', 'taskflow'),
        autoLoadEntities: true,
        // Set DB_SYNCHRONIZE=false in production and run database/schema.sql instead
        synchronize: config.get<string>('DB_SYNCHRONIZE', 'true') === 'true',
      }),
    }),

    // 2. NoSQL Database (MongoDB) for flexible, high-volume website event logs
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>(
          'MONGO_URI',
          'mongodb://localhost:27017/taskflow_events',
        ),
      }),
    }),

    AuthModule,
    UsersModule,
    TasksModule,
    CommentsModule,
    EventsModule,
  ],
})
export class AppModule {}
