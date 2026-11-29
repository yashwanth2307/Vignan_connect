import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LibraryService {
  constructor(private prisma: PrismaService) {}

  // ── Book Catalog Search ──
  async getBooks(query?: { search?: string; category?: string; departmentId?: string }) {
    const where: any = {};

    if (query?.category) where.category = query.category;
    if (query?.departmentId) where.departmentId = query.departmentId;
    if (query?.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { author: { contains: query.search, mode: 'insensitive' } },
        { isbn: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.book.findMany({
      where,
      include: {
        department: true,
        copies: { select: { id: true, accessionNumber: true, barcode: true, status: true } },
      },
      orderBy: { title: 'asc' },
      take: 100,
    });
  }

  // ── Add Book & Generate Copies ──
  async addBook(userId: string, data: {
    title: string;
    author: string;
    isbn?: string;
    publisher?: string;
    edition?: string;
    publicationYear?: number;
    departmentId?: string;
    category?: string;
    shelfLocation?: string;
    totalCopies: number;
    coverUrl?: string;
  }) {
    const copiesCount = Math.max(1, data.totalCopies || 1);

    const book = await this.prisma.book.create({
      data: {
        title: data.title,
        author: data.author,
        isbn: data.isbn,
        publisher: data.publisher,
        edition: data.edition,
        publicationYear: data.publicationYear,
        departmentId: data.departmentId,
        category: data.category || 'General',
        shelfLocation: data.shelfLocation,
        totalCopies: copiesCount,
        availableCopies: copiesCount,
        coverUrl: data.coverUrl,
        createdById: userId,
      },
    });

    // Automatically generate copies with barcodes
    const prefix = data.title.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'BK');
    for (let i = 1; i <= copiesCount; i++) {
      const accessionNumber = `VITS-ACC-${Date.now().toString().slice(-5)}-${i}`;
      const barcode = `BAR-${prefix}-${Date.now().toString().slice(-4)}${i}`;
      await this.prisma.bookCopy.create({
        data: {
          bookId: book.id,
          accessionNumber,
          barcode,
          status: 'AVAILABLE',
        },
      });
    }

    return this.prisma.book.findUnique({
      where: { id: book.id },
      include: { copies: true },
    });
  }

  // ── Issue / Borrow Book ──
  async borrowBook(issuedById: string, data: {
    bookCopyId?: string;
    barcode?: string;
    userId: string;
    rollOrEmpNo: string;
    daysAllowed?: number;
  }) {
    let copy;
    if (data.bookCopyId) {
      copy = await this.prisma.bookCopy.findUnique({ where: { id: data.bookCopyId } });
    } else if (data.barcode) {
      copy = await this.prisma.bookCopy.findUnique({ where: { barcode: data.barcode } });
    }

    if (!copy) throw new NotFoundException('Book copy not found');
    if (copy.status !== 'AVAILABLE') throw new BadRequestException(`Book copy is not available (Current status: ${copy.status})`);

    const days = data.daysAllowed || 14;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + days);

    const borrow = await this.prisma.bookBorrow.create({
      data: {
        bookCopyId: copy.id,
        userId: data.userId,
        rollOrEmpNo: data.rollOrEmpNo,
        issueDate: new Date(),
        dueDate,
        status: 'BORROWED',
        issuedById,
      },
    });

    await this.prisma.bookCopy.update({
      where: { id: copy.id },
      data: { status: 'ISSUED' },
    });

    await this.prisma.book.update({
      where: { id: copy.bookId },
      data: { availableCopies: { decrement: 1 } },
    });

    return borrow;
  }

  // ── Return Book & Calculate Fines ──
  async returnBook(receivedById: string, borrowId: string) {
    const borrow = await this.prisma.bookBorrow.findUnique({
      where: { id: borrowId },
      include: { bookCopy: true },
    });

    if (!borrow) throw new NotFoundException('Borrow record not found');
    if (borrow.status === 'RETURNED') throw new BadRequestException('Book is already returned');

    const now = new Date();
    let fineAmount = 0;
    if (now > borrow.dueDate) {
      const diffTime = Math.abs(now.getTime() - borrow.dueDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      fineAmount = diffDays * 5; // 5 rupees per day overdue
    }

    const updated = await this.prisma.bookBorrow.update({
      where: { id: borrowId },
      data: {
        returnDate: now,
        status: 'RETURNED',
        fineAmount,
        receivedById,
      },
    });

    await this.prisma.bookCopy.update({
      where: { id: borrow.bookCopyId },
      data: { status: 'AVAILABLE' },
    });

    await this.prisma.book.update({
      where: { id: borrow.bookCopy.bookId },
      data: { availableCopies: { increment: 1 } },
    });

    return updated;
  }

  // ── User's Active & Historical Borrows ──
  async getMyBorrows(userId: string) {
    return this.prisma.bookBorrow.findMany({
      where: { userId },
      include: {
        bookCopy: {
          include: { book: true },
        },
      },
      orderBy: { issueDate: 'desc' },
    });
  }

  // ── Admin Library Metrics ──
  async getAdminStats() {
    const [totalBooks, totalCopies, activeBorrows, overdueBorrows] = await Promise.all([
      this.prisma.book.count(),
      this.prisma.bookCopy.count(),
      this.prisma.bookBorrow.count({ where: { status: 'BORROWED' } }),
      this.prisma.bookBorrow.count({
        where: {
          status: 'BORROWED',
          dueDate: { lt: new Date() },
        },
      }),
    ]);

    return {
      totalBooks,
      totalCopies,
      activeBorrows,
      overdueBorrows,
    };
  }

  // ── Circulation Borrows List for Library Admin ──
  async getAllBorrows(query?: { status?: string; search?: string }) {
    const where: any = {};
    if (query?.status) where.status = query.status;
    if (query?.search) {
      where.OR = [
        { rollOrEmpNo: { contains: query.search, mode: 'insensitive' } },
        { bookCopy: { barcode: { contains: query.search, mode: 'insensitive' } } },
        { bookCopy: { accessionNumber: { contains: query.search, mode: 'insensitive' } } },
        { bookCopy: { book: { title: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    return this.prisma.bookBorrow.findMany({
      where,
      include: {
        bookCopy: {
          include: { book: true },
        },
      },
      orderBy: { issueDate: 'desc' },
      take: 100,
    });
  }
}
