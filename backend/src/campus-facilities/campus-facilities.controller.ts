import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CampusFacilitiesService } from './campus-facilities.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Campus Facilities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('campus-facilities')
export class CampusFacilitiesController {
  constructor(private readonly service: CampusFacilitiesService) {}

  @Get('bus-routes')
  @ApiOperation({ summary: 'List campus bus routes and stops' })
  getBusRoutes() {
    return this.service.getBusRoutes();
  }

  @Post('bus-routes')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create new bus route with stops' })
  createBusRoute(@Body() body: any) {
    return this.service.createBusRoute(body);
  }

  @Post('transport-allocate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Allocate student transport pass' })
  allocateTransport(@Body() body: { studentId: string; busRouteId: string; busStopId: string }) {
    return this.service.allocateTransport(body.studentId, body.busRouteId, body.busStopId);
  }

  @Get('hostel-blocks')
  @ApiOperation({ summary: 'List hostel blocks, rooms, and occupancy' })
  getHostelBlocks() {
    return this.service.getHostelBlocks();
  }

  @Post('hostel-allocate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Allocate hostel room bed to student' })
  allocateHostel(@Body() body: { studentId: string; roomId: string }) {
    return this.service.allocateHostel(body.studentId, body.roomId);
  }

  @Get('complaints')
  @ApiOperation({ summary: 'List complaints' })
  getComplaints(@Req() req: any) {
    return this.service.getComplaints(req.user.sub, req.user.role);
  }

  @Post('complaints')
  @ApiOperation({ summary: 'Lodge a campus or hostel complaint' })
  createComplaint(@Body() body: any, @Req() req: any) {
    return this.service.createComplaint(req.user.sub, body);
  }

  @Patch('complaints/:id/resolve')
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Resolve a complaint' })
  resolveComplaint(@Param('id') id: string, @Body() body: { notes?: string }) {
    return this.service.resolveComplaint(id, body.notes);
  }
}
