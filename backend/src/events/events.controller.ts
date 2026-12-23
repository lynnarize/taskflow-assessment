import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { EventsService } from './events.service';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({ summary: 'Record a website tracking event in MongoDB' })
  track(
    @Body() dto: CreateEventDto,
    @Req() req: { user?: AuthUser },
    @Headers('user-agent') userAgent = '',
  ) {
    return this.eventsService.track(dto, req.user, userAgent);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Review captured events and counts (ADMIN sees all; MEMBER sees own events)',
  })
  findAll(@Query() query: QueryEventsDto, @Req() req: { user: AuthUser }) {
    return this.eventsService.findAll(query, req.user);
  }
}
