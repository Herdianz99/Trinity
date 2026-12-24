import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { HrInboxService } from './hr-inbox.service';
import { CreateEmployeeThreadDto } from './dto/create-employee-thread.dto';
import { CreateHrThreadDto } from './dto/create-hr-thread.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { QueryThreadsDto } from './dto/query-threads.dto';

@ApiTags('HR Confidential Inbox')
@ApiBearerAuth()
@Controller('hr-inbox')
export class HrInboxController {
  constructor(private readonly service: HrInboxService) {}

  // ---- EMPLEADO (scoped estrictamente por JWT employeeId) ----

  @UseGuards(AuthGuard('jwt'))
  @Get('me/threads')
  listForEmployee(@CurrentUser('id') userId: string) {
    return this.service.listForEmployee(userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('me/threads')
  createByEmployee(@CurrentUser('id') userId: string, @Body() dto: CreateEmployeeThreadDto) {
    return this.service.createByEmployee(userId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('me/threads/:id')
  detailForEmployee(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.service.detailForEmployee(userId, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('me/threads/:id/messages')
  replyByEmployee(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.service.replyByEmployee(userId, id, dto);
  }

  // ---- RECURSOS HUMANOS / ADMIN (bloqueado estrictamente para SUPERVISOR y demas roles) ----

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Get('admin/unread-count')
  unreadCountForHr() {
    return this.service.unreadCountForHr();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Get('admin/employees')
  listEmployeesForHr() {
    return this.service.listEmployeesForHr();
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Get('admin/threads')
  listForHr(@Query() query: QueryThreadsDto) {
    return this.service.listForHr(query);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Post('admin/threads')
  createByHr(@CurrentUser('id') hrUserId: string, @Body() dto: CreateHrThreadDto) {
    return this.service.createByHr(hrUserId, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Get('admin/threads/:id')
  detailForHr(@Param('id') id: string) {
    return this.service.detailForHr(id);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Post('admin/threads/:id/messages')
  replyByHr(
    @CurrentUser('id') hrUserId: string,
    @Param('id') id: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.service.replyByHr(hrUserId, id, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RRHH)
  @Patch('admin/threads/:id/status')
  updateStatus(
    @CurrentUser('id') hrUserId: string,
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.service.updateStatus(hrUserId, id, dto);
  }
}
