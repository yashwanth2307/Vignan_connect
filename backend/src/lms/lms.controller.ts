import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { LmsService } from './lms.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('LMS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('lms')
export class LmsController {
  constructor(private readonly service: LmsService) {}

  @Get('courses')
  @ApiOperation({ summary: 'Get courses for current user role' })
  getCourses(@Req() req: any) {
    return this.service.getCourses(req.user.sub, req.user.role);
  }

  @Get('courses/:id')
  @ApiOperation({ summary: 'Get course details with materials, assignments, quizzes' })
  getCourseDetails(@Param('id') id: string) {
    return this.service.getCourseDetails(id);
  }

  @Post('courses/:id/enroll')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Self-enroll in course offering' })
  enroll(@Param('id') id: string, @Req() req: any) {
    return this.service.enroll(req.user.sub, id);
  }

  @Post('courses/:id/materials')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Upload course material' })
  createMaterial(
    @Param('id') id: string,
    @Body() body: { title: string; fileUrl: string },
    @Req() req: any,
  ) {
    return this.service.createMaterial(req.user.sub, id, body);
  }

  @Post('courses/:id/question-banks')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create question bank' })
  createQuestionBank(
    @Param('id') id: string,
    @Body() body: { title: string; description?: string; category?: string; tags?: string[] },
    @Req() req: any,
  ) {
    return this.service.createQuestionBank(req.user.sub, { ...body, courseOfferingId: id });
  }

  @Post('question-banks/:id/questions')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Add question to question bank' })
  addQuestion(
    @Param('id') id: string,
    @Body() body: {
      prompt: string;
      codeSnippet?: string;
      questionType?: string;
      options: Array<{ id: string; text: string; isCorrect: boolean; explanation?: string }>;
      points?: number;
      explanation?: string;
    },
  ) {
    return this.service.addQuestionToBank(id, body);
  }

  @Post('courses/:id/quizzes')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create quiz' })
  createQuiz(
    @Param('id') id: string,
    @Body() body: {
      title: string;
      durationMin: number;
      startsAt: Date;
      endsAt: Date;
      questionIds?: string[];
    },
  ) {
    return this.service.createQuiz(id, body);
  }

  @Post('quizzes/:id/attempt')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Attempt quiz with auto-evaluation' })
  attemptQuiz(
    @Param('id') id: string,
    @Body() body: { answers: Array<{ questionId: string; selectedOption: string }> },
    @Req() req: any,
  ) {
    return this.service.attemptQuiz(req.user.sub, id, body.answers);
  }

  @Post('submissions/:id/grade')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Grade assignment submission' })
  gradeSubmission(
    @Param('id') id: string,
    @Body() body: { score: number; maxScore?: number; feedback?: string; rubrics?: Record<string, number> },
    @Req() req: any,
  ) {
    return this.service.gradeSubmission(req.user.sub, id, body);
  }

  @Get('courses/:id/analytics')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get course progress and quiz analytics' })
  getAnalytics(@Param('id') id: string) {
    return this.service.getCourseAnalytics(id);
  }
}
