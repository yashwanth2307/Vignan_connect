import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RagService } from './rag.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('RAG & LangChain')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('index-text')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Index syllabus, circular, or policy text into LangChain RAG chunks' })
  indexText(
    @Body()
    body: {
      sourceId?: string;
      sourceType?: string;
      sourceTitle: string;
      text: string;
      sectionId?: string;
    },
  ) {
    return this.ragService.indexDocument({
      sourceId: body.sourceId || `doc-${Date.now()}`,
      sourceType: body.sourceType || 'POLICY',
      sourceTitle: body.sourceTitle,
      text: body.text,
      sectionId: body.sectionId || null,
    });
  }

  @Post('index-material/:materialId')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Extract and index an uploaded LMS material into RAG chunks' })
  indexMaterial(@Param('materialId') materialId: string) {
    return this.ragService.indexLmsMaterial(materialId);
  }

  @Post('query')
  @ApiOperation({ summary: 'Query campus RAG knowledge base with role & section isolation' })
  query(@Body() body: { question: string; topK?: number }, @Req() req: any) {
    return this.ragService.queryRag(req.user.sub, req.user.role, body.question, body.topK || 4);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Get indexed RAG documents and vector chunk counts' })
  getStats() {
    return this.ragService.getStats();
  }
}
