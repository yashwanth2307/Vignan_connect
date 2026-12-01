import {
  Controller,
  Get,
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
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('AI Campus Assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(private readonly service: AiAssistantService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get AI engine status, active LLM provider, and student profile readiness' })
  getStatus(@Req() req: any) {
    return this.service.getAiStatus(req.user.sub, req.user.role);
  }

  @Post('query')
  @ApiOperation({ summary: 'Ask AI Campus Assistant with multi-turn context, profile activity, and citations' })
  query(
    @Body() body: { message: string; history?: Array<{ role: 'user' | 'assistant'; content: string }> },
    @Req() req: any,
    @Ip() ip: string,
  ) {
    return this.service.processQuery(req.user.sub, req.user.role, body.message, ip, body.history);
  }

  @Post('profile-review')
  @ApiOperation({ summary: 'AI Student Profile Review, skill-gap analysis, and placement matching' })
  reviewProfile(@Req() req: any) {
    return this.service.reviewStudentProfile(req.user.sub);
  }

  @Post('generate-resume')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Auto-generate structured ATS resume from student profile, activity, projects, and posted certificates' })
  generateResume(
    @Body() body: { targetRole?: string; customInstructions?: string },
    @Req() req: any,
  ) {
    return this.service.generateStudentResume(req.user.sub, body?.targetRole, body?.customInstructions);
  }

  @Post('learning-roadmap')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Generate personalized learning recommendations and roadmap from student profile, marks, and certificates' })
  getLearningRoadmap(
    @Body() body: { targetRole?: string },
    @Req() req: any,
  ) {
    return this.service.generateLearningRoadmap(req.user.sub, body?.targetRole);
  }

  @Post('talent-search')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TPO)
  @ApiOperation({ summary: 'AI Faculty Talent Search across student skills, projects, and achievements' })
  searchTalent(
    @Body() body: { query: string; departmentId?: string },
    @Req() req: any,
  ) {
    return this.service.searchTalentAi(body.query || '', body.departmentId, req.user);
  }

  @Post('feedback')
  @ApiOperation({ summary: 'Submit feedback rating on an AI Campus Assistant answer' })
  submitFeedback(
    @Body() body: { query: string; answerPreview?: string; rating: 'UP' | 'DOWN'; comment?: string },
    @Req() req: any,
  ) {
    return this.service.submitFeedback(req.user.sub, req.user.role, body);
  }
}
