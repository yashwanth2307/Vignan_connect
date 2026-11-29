import {
  Controller,
  Get,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ParentPortalService } from './parent-portal.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Parent Portal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('parent-portal')
export class ParentPortalController {
  constructor(private readonly service: ParentPortalService) {}

  @Get('student-overview')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get linked student academic progress, attendance, and fee status' })
  getOverview(@Req() req: any) {
    return this.service.getStudentOverview(req.user.sub);
  }
}
