import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AdmissionsService } from './admissions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Admissions')
@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly service: AdmissionsService) {}

  @Post('apply')
  @ApiOperation({ summary: 'Submit admission application with documents' })
  apply(@Body() body: any) {
    return this.service.apply(body);
  }

  @Get('applications')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'List and filter admission applications' })
  getApplications(@Query() query: { status?: string; departmentCode?: string }) {
    return this.service.getApplications(query);
  }

  @Patch('applications/:id/review')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Review application status' })
  reviewApplication(
    @Param('id') id: string,
    @Body() body: { status: string; remarks?: string },
    @Req() req: any,
  ) {
    return this.service.reviewApplication(id, req.user.sub, body);
  }

  @Post('applications/:id/onboard')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Onboard approved candidate into active Student and User account' })
  onboard(@Param('id') id: string) {
    return this.service.onboardApplicant(id);
  }
}
