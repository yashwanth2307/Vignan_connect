import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Ip,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AiAssistantService } from './ai-assistant.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('AI Campus Assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(private readonly service: AiAssistantService) {}

  @Post('query')
  @ApiOperation({ summary: 'Ask AI Campus Assistant with role-authorized institutional context and citations' })
  query(
    @Body() body: { message: string },
    @Req() req: any,
    @Ip() ip: string,
  ) {
    return this.service.processQuery(req.user.sub, req.user.role, body.message, ip);
  }

  @Post('profile-review')
  @ApiOperation({ summary: 'AI Student Profile Review, skill-gap analysis, and placement matching' })
  reviewProfile(@Req() req: any) {
    return this.service.reviewStudentProfile(req.user.sub);
  }

  @Post('talent-search')
  @ApiOperation({ summary: 'AI Faculty Talent Search across student skills, projects, and achievements' })
  searchTalent(
    @Body() body: { query: string; departmentId?: string },
  ) {
    return this.service.searchTalentAi(body.query || '', body.departmentId);
  }
}
