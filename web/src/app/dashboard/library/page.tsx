'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Library, BookOpen, Search, CheckCircle, Clock,
  Plus, AlertCircle, ArrowRight
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function LibraryManagementPage() {
  const { user } = useAuth();
  const [books, setBooks] = useState<any[]>([]);
  const [myBorrows, setMyBorrows] = useState<any[]>([]);
  const [stats, setStats] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'catalog' | 'my-borrows'>('catalog');

  // Add Book Modal (Admin/Librarian)
  const [showAddModal, setShowAddModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    isbn: '',
    publisher: '',
    category: 'Computer Science',
    shelfLocation: 'A-12',
    totalCopies: 5,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadLibrary();
  }, [category]);

  const loadLibrary = async () => {
    try {
      setLoading(true);
      const query = category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : '';
      const [bks, borrows, st] = await Promise.all([
        api.get<any[]>(`/library/books${query}`),
        api.get<any[]>('/library/my-borrows').catch(() => []),
        api.get<any>('/library/admin/stats').catch(() => null),
      ]);
      setBooks(bks);
      setMyBorrows(borrows);
      setStats(st);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/library/books', bookForm);
      setShowAddModal(false);
      setBookForm({
        title: '',
        author: '',
        isbn: '',
        publisher: '',
        category: 'Computer Science',
        shelfLocation: 'A-12',
        totalCopies: 5,
      });
      loadLibrary();
    } catch (err: any) {
      alert(err.message || 'Failed to add book');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStaff = user?.role === 'ADMIN' || user?.role === 'HOD';

  const filteredBooks = books.filter((b) =>
    b.title?.toLowerCase().includes(search.toLowerCase()) ||
    b.author?.toLowerCase().includes(search.toLowerCase()) ||
    b.isbn?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Library className="w-7 h-7 text-indigo-600" />
            Central Library & Digital Repository
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Automated accessioning, book circulation, barcode tracking, and overdue fine management.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isStaff && (
            <Button
              onClick={() => setShowAddModal(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 shadow-xs"
            >
              <Plus className="w-4 h-4" /> Add Title & Barcodes
            </Button>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Total Titles</span>
              <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">{stats.totalBooks}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Physical Copies</span>
              <p className="text-xl font-bold text-blue-600 mt-1">{stats.totalCopies}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Currently Issued</span>
              <p className="text-xl font-bold text-amber-600 mt-1">{stats.activeBorrows}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Overdue Items</span>
              <p className="text-xl font-bold text-red-600 mt-1">{stats.overdueBorrows}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'catalog'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          Catalog Search ({books.length})
        </button>
        <button
          onClick={() => setActiveTab('my-borrows')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'my-borrows'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          My Issued Books ({myBorrows.length})
        </button>
      </div>

      {/* Tab 1: Catalog View */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by title, author, or ISBN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-white dark:bg-gray-800"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium"
            >
              <option value="ALL">All Categories</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Electronics & Comm">Electronics & Comm</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Management">Management</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              <div className="col-span-full py-12 text-center text-sm text-gray-400">Loading catalog...</div>
            ) : filteredBooks.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-800">
                No titles matching search.
              </div>
            ) : (
              filteredBooks.map((b) => (
                <Card key={b.id} className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs hover:border-indigo-300 transition-colors">
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                        {b.category}
                      </span>
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white mt-1.5 line-clamp-1">
                        {b.title}
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">By {b.author}</p>
                    </div>

                    <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-xs text-gray-500">
                      <span>Shelf: <strong>{b.shelfLocation || 'Stack 1'}</strong></span>
                      <span className={`font-semibold ${b.availableCopies > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                        {b.availableCopies} of {b.totalCopies} Available
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 2: My Borrows */}
      {activeTab === 'my-borrows' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            {myBorrows.length === 0 ? (
              <div className="p-12 text-center text-sm text-gray-400">
                You have no active borrowed books.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                    <th className="p-3.5 pl-5">Book Title</th>
                    <th className="p-3.5">Accession / Barcode</th>
                    <th className="p-3.5">Issue Date</th>
                    <th className="p-3.5">Due Date</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 pr-5">Overdue Fine</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {myBorrows.map((br: any) => {
                    const isOverdue = new Date() > new Date(br.dueDate) && br.status === 'BORROWED';
                    return (
                      <tr key={br.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750">
                        <td className="p-3.5 pl-5 font-semibold text-gray-900 dark:text-white">
                          {br.bookCopy?.book?.title}
                        </td>
                        <td className="p-3.5 font-mono text-gray-500">
                          {br.bookCopy?.accessionNumber}
                        </td>
                        <td className="p-3.5 text-gray-500">
                          {new Date(br.issueDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3.5 text-gray-500">
                          {new Date(br.dueDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              isOverdue
                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            }`}
                          >
                            {isOverdue ? 'Overdue' : br.status}
                          </span>
                        </td>
                        <td className="p-3.5 pr-5 font-semibold text-red-600">
                          {br.fineAmount > 0 ? `₹${br.fineAmount}` : 'Nil'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Title Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" /> Add Book to Catalog
            </h3>
            <form onSubmit={handleAddBook} className="space-y-3">
              <div>
                <Label className="text-xs font-semibold">Book Title</Label>
                <Input
                  required
                  placeholder="e.g. Introduction to Algorithms"
                  value={bookForm.title}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold">Author</Label>
                  <Input
                    required
                    placeholder="e.g. Cormen, Leiserson"
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">ISBN</Label>
                  <Input
                    placeholder="978-0262033848"
                    value={bookForm.isbn}
                    onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold">Category</Label>
                  <Input
                    value={bookForm.category}
                    onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Total Copies</Label>
                  <Input
                    type="number"
                    min={1}
                    value={bookForm.totalCopies}
                    onChange={(e) => setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-indigo-600 text-white">
                  {isSubmitting ? 'Generating...' : 'Save & Print Barcodes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
