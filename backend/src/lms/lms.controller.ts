import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';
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
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get courses for current user role' })
  getCourses(@Req() req: any) {
    return this.service.getCourses(req.user.sub, req.user.role);
  }

  @Get('options')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Get department subjects and sections for faculty LMS course creation' })
  getFacultyCourseOptions(@Req() req: any) {
    return this.service.getFacultyCourseOptions(req.user.sub);
  }

  @Post('courses')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Initialize an LMS course offering for faculty' })
  createFacultyCourse(
    @Req() req: any,
    @Body() body: { subjectId: string; sectionId: string },
  ) {
    return this.service.createFacultyCourse(req.user.sub, body);
  }

  @Get('courses/:id')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get course details with materials, assignments, quizzes' })
  getCourseDetails(@Param('id') id: string, @Req() req: any) {
    return this.service.getCourseDetails(id, req.user.sub, req.user.role);
  }

  @Post('courses/:id/enroll')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Self-enroll in course offering' })
  enroll(@Param('id') id: string, @Req() req: any) {
    return this.service.enroll(req.user.sub, id);
  }

  @Post('courses/:id/materials')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Upload course material' })
  createMaterial(
    @Param('id') id: string,
    @Body() body: { title: string; fileUrl: string },
    @Req() req: any,
  ) {
    return this.service.createMaterial(req.user.sub, id, body);
  }

  @Post('courses/:id/materials/upload')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = './uploads/materials';
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        if (
          file.mimetype === 'application/pdf' ||
          file.originalname.toLowerCase().endsWith('.pdf') ||
          file.mimetype.startsWith('application/vnd.')
        ) {
          cb(null, true);
        } else {
          cb(new BadRequestException('Only PDF or presentation files are allowed for course materials!'), false);
        }
      },
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload PDF course material file' })
  uploadMaterialFile(
    @Param('id') id: string,
    @Body() body: { title?: string },
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) {
      throw new BadRequestException('Please attach a PDF material file');
    }
    const fileUrl = `/uploads/materials/${file.filename}`;
    const title = body?.title?.trim() || file.originalname.replace(/\.pdf$/i, '');
    return this.service.createMaterial(req.user.sub, id, { title, fileUrl });
  }

  @Post('courses/:id/question-banks')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Create question bank' })
  createQuestionBank(
    @Param('id') id: string,
    @Body() body: { title: string; description?: string; category?: string; tags?: string[] },
    @Req() req: any,
  ) {
    return this.service.createQuestionBank(req.user.sub, { ...body, courseOfferingId: id });
  }

  @Post('question-banks/:id/questions')
  @Roles(UserRole.FACULTY, UserRole.HOD)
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
  @Roles(UserRole.FACULTY, UserRole.HOD)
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
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Grade assignment submission' })
  gradeSubmission(
    @Param('id') id: string,
    @Body() body: { score: number; maxScore?: number; feedback?: string; rubrics?: Record<string, number> },
    @Req() req: any,
  ) {
    return this.service.gradeSubmission(req.user.sub, id, body);
  }

  @Get('courses/:id/analytics')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Get course progress and quiz analytics' })
  getAnalytics(@Param('id') id: string) {
    return this.service.getCourseAnalytics(id);
  }
}
