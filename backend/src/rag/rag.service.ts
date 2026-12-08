import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

interface RagChunkRow {
  id: string;
  sourceId: string;
  sourceType: string;
  sourceTitle: string;
  sectionId: string | null;
  courseOfferingId: string | null;
  chunkIndex: number;
  content: string;
  embeddingJson: string | null;
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 120,
  });

  constructor(private readonly prisma: PrismaService) {}

  private getGeminiKey(): string | undefined {
    return process.env.GEMINI_API_KEY || (process.env.AI_PROVIDER === 'gemini' ? process.env.AI_API_KEY : undefined);
  }

  private async embedText(text: string): Promise<number[] | null> {
    const apiKey = this.getGeminiKey();
    if (!apiKey) return null;
    try {
      const embeddings = new GoogleGenerativeAIEmbeddings({
        apiKey,
        modelName: 'text-embedding-004',
      });
      return await embeddings.embedQuery(text);
    } catch (e: any) {
      this.logger.warn(`Gemini embedding fallback to lexical similarity: ${e?.message}`);
      return null;
    }
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (!a.length || a.length !== b.length) return 0;
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom > 0 ? dot / denom : 0;
  }

  private lexicalScore(query: string, content: string): number {
    const qTokens = new Set(
      query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2),
    );
    if (qTokens.size === 0) return 0;
    const lower = content.toLowerCase();
    let hits = 0;
    for (const tok of qTokens) {
      if (lower.includes(tok)) hits += 1;
    }
    return hits / qTokens.size;
  }

  private extractPlainTextFromPdfBuffer(buf: Buffer): string {
    const raw = buf.toString('latin1');
    const matches = raw.match(/\(([^()]{3,200})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\[nrt]/g, ' ').replace(/[^\x20-\x7E]/g, ' ').trim())
      .filter((s) => s.length > 3);
    return cleaned.join(' ');
  }

  async indexDocument(params: {
    sourceId: string;
    sourceType: string;
    sourceTitle: string;
    text: string;
    sectionId?: string | null;
    courseOfferingId?: string | null;
  }) {
    const cleanText = (params.text || '').trim();
    if (!cleanText) {
      return { indexedChunks: 0, sourceTitle: params.sourceTitle };
    }

    const docs = await this.splitter.createDocuments([cleanText]);
    await this.prisma.$executeRawUnsafe(
      `DELETE FROM "rag_document_chunks" WHERE "sourceId" = $1`,
      params.sourceId,
    );

    let indexedChunks = 0;
    for (let i = 0; i < docs.length; i++) {
      const content = docs[i].pageContent.trim();
      if (!content) continue;
      const vector = await this.embedText(content);
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO "rag_document_chunks" ("id", "sourceId", "sourceType", "sourceTitle", "sectionId", "courseOfferingId", "chunkIndex", "content", "embeddingJson")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        uuidv4(),
        params.sourceId,
        params.sourceType,
        params.sourceTitle,
        params.sectionId || null,
        params.courseOfferingId || null,
        i,
        content,
        vector ? JSON.stringify(vector) : null,
      );
      indexedChunks += 1;
    }

    return { indexedChunks, sourceTitle: params.sourceTitle };
  }

  async indexLmsMaterial(materialId: string) {
    const material = await this.prisma.material.findUnique({
      where: { id: materialId },
      include: { courseOffering: { include: { subject: true } } },
    });
    if (!material) throw new NotFoundException('LMS material not found');

    let extracted = `${material.title} — ${material.courseOffering.subject.code} ${material.courseOffering.subject.title}.`;
    if (material.fileUrl.startsWith('/uploads/')) {
      const diskPath = path.join(process.cwd(), material.fileUrl.replace(/^\/+/, ''));
      if (fs.existsSync(diskPath)) {
        const buf = fs.readFileSync(diskPath);
        const pdfText = this.extractPlainTextFromPdfBuffer(buf);
        if (pdfText.length > 20) {
          extracted += '\n\n' + pdfText;
        }
      }
    }

    return this.indexDocument({
      sourceId: material.id,
      sourceType: 'LMS_MATERIAL',
      sourceTitle: `${material.courseOffering.subject.code}: ${material.title}`,
      text: extracted,
      sectionId: material.courseOffering.sectionId,
      courseOfferingId: material.courseOfferingId,
    });
  }

  async queryRag(userId: string, role: string, question: string, topK = 4) {
    let studentSectionId: string | null = null;
    if (role === 'STUDENT') {
      const st = await this.prisma.student.findUnique({
        where: { userId },
        select: { sectionId: true },
      });
      studentSectionId = st?.sectionId || '__NONE__';
    }

    const rows = (await this.prisma.$queryRawUnsafe(
      studentSectionId
        ? `SELECT "id", "sourceId", "sourceType", "sourceTitle", "sectionId", "courseOfferingId", "chunkIndex", "content", "embeddingJson"
           FROM "rag_document_chunks"
           WHERE "sectionId" IS NULL OR "sectionId" = $1
           LIMIT 300`
        : `SELECT "id", "sourceId", "sourceType", "sourceTitle", "sectionId", "courseOfferingId", "chunkIndex", "content", "embeddingJson"
           FROM "rag_document_chunks"
           LIMIT 300`,
      ...(studentSectionId ? [studentSectionId] : []),
    )) as RagChunkRow[];

    if (!rows || rows.length === 0) {
      return {
        answer:
          'No documents have been indexed into the RAG vector store yet. Faculty or Admins can index LMS PDFs or circulars via /api/rag/index-text or /api/rag/index-material/:id.',
        sources: [],
        mode: 'empty',
      };
    }

    const queryVec = await this.embedText(question);
    const scored = rows
      .map((r) => {
        let score = this.lexicalScore(question, r.content);
        if (queryVec && r.embeddingJson) {
          try {
            const vec = JSON.parse(r.embeddingJson) as number[];
            const cos = this.cosineSimilarity(queryVec, vec);
            score = cos * 0.8 + score * 0.2;
          } catch {
            // keep lexical score
          }
        }
        return { ...r, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    const contextText = scored
      .map((c, idx) => `[Source ${idx + 1}: ${c.sourceTitle} (${c.sourceType})]\n${c.content}`)
      .join('\n\n');

    const apiKey = this.getGeminiKey();
    if (apiKey) {
      try {
        const llm = new ChatGoogleGenerativeAI({
          apiKey,
          model: process.env.AI_MODEL || 'gemini-2.5-flash',
          temperature: 0.2,
        });
        const response = await llm.invoke([
          [
            'system',
            'You are V-Connect RAG Campus Assistant. Answer ONLY from the provided context chunks and cite [Source N]. If the context does not contain the answer, say so clearly.',
          ],
          ['human', `Context:\n${contextText}\n\nQuestion: ${question}`],
        ]);
        const answerText =
          typeof response.content === 'string'
            ? response.content
            : JSON.stringify(response.content);

        return {
          answer: answerText,
          mode: 'langchain-gemini-rag',
          sources: scored.map((s) => ({
            sourceId: s.sourceId,
            sourceType: s.sourceType,
            sourceTitle: s.sourceTitle,
            score: Math.round(s.score * 1000) / 1000,
          })),
        };
      } catch (e: any) {
        this.logger.warn(`LangChain LLM fallback to extractive RAG summary: ${e?.message}`);
      }
    }

    return {
      answer: `Top matching campus document excerpts:\n\n${scored
        .map((s, i) => `• **[${i + 1}] ${s.sourceTitle}**: ${s.content.slice(0, 260)}`)
        .join('\n\n')}`,
      mode: 'extractive-rag-fallback',
      sources: scored.map((s) => ({
        sourceId: s.sourceId,
        sourceType: s.sourceType,
        sourceTitle: s.sourceTitle,
        score: Math.round(s.score * 1000) / 1000,
      })),
    };
  }

  async getStats() {
    const rows = (await this.prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS chunks, COUNT(DISTINCT "sourceId")::int AS documents FROM "rag_document_chunks"`,
    )) as Array<{ chunks: number; documents: number }>;
    return rows[0] || { chunks: 0, documents: 0 };
  }
}
