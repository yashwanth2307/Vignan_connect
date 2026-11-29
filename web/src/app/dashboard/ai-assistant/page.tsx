'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Bot, Send, Sparkles, ExternalLink, ShieldCheck,
  Calendar, FileText, ClipboardCheck, ArrowRight, User
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  citations?: Array<{ type: string; id: string; title: string; link: string }>;
  timestamp: string;
}

const SAMPLE_PROMPTS = [
  'What is my overall attendance percentage?',
  'What classes do I have scheduled today?',
  'Do I have any assignments due this week?',
  'Show recent campus notices and circulars',
  'What are my published internal marks?',
];

export default function AiAssistantPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hello ${user?.name || ''}! I am your **V-Connect 2.0 AI Campus Assistant**.\n\nI have authorized access to your attendance records, lecture timetables, examination marks, assignment deadlines, and official institutional circulars.\n\nHow can I help you today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (queryText?: string) => {
    const text = (queryText || input).trim();
    if (!text || loading) return;

    const userMsg: Message = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post<any>('/ai-assistant/query', { message: text });
      const assistantMsg: Message = {
        role: 'assistant',
        content: res.answer,
        citations: res.citations,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'I encountered an error retrieving institutional records. Please try again or visit the respective dashboard module directly.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex items-center justify-between p-4 sm:p-6 bg-gradient-to-r from-indigo-500/10 via-blue-500/10 to-transparent dark:from-indigo-950/40 dark:via-blue-950/20 rounded-2xl border border-indigo-100 dark:border-indigo-900/60 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
            <Bot className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              AI Campus Assistant
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                Authorized RAG
              </span>
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Answers natural language questions strictly from verified college records with citations.
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
          <ShieldCheck className="w-4 h-4" /> Role Protected
        </div>
      </div>

      {/* Suggested Quick Queries */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-gray-400 font-medium shrink-0 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Suggestions:
        </span>
        {SAMPLE_PROMPTS.map((prompt, i) => (
          <button
            key={i}
            onClick={() => handleSend(prompt)}
            disabled={loading}
            className="px-3 py-1.5 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 dark:hover:border-indigo-600 text-gray-700 dark:text-gray-300 whitespace-nowrap transition-colors shadow-2xs"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
        <CardContent className="p-4 sm:p-6 space-y-4 min-h-[420px] max-h-[550px] overflow-y-auto">
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={idx}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-sm leading-relaxed space-y-3 ${
                    isUser
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : 'bg-gray-50 dark:bg-gray-750 text-gray-900 dark:text-gray-100 border border-gray-100 dark:border-gray-700/60 rounded-bl-xs'
                  }`}
                >
                  {/* Message Prose */}
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Grounded Institutional Citations */}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="pt-2 border-t border-gray-200/50 dark:border-gray-600/50 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> Official Records Cited
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {msg.citations.map((c, cIdx) => (
                          <Link
                            key={cIdx}
                            href={c.link}
                            className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-gray-800 border border-indigo-100 dark:border-indigo-900/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs text-indigo-700 dark:text-indigo-300 font-medium transition-colors"
                          >
                            <span className="truncate">{c.title}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-1 text-indigo-400" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className={`text-[10px] text-right ${isUser ? 'text-blue-100' : 'text-gray-400'}`}>
                    {msg.timestamp}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 animate-pulse border border-gray-100 dark:border-gray-700">
                Retrieving institutional records and computing response...
              </div>
            </div>
          )}
        </CardContent>

        {/* Input Bar */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex items-center gap-2">
          <Input
            placeholder="Ask about your attendance, timetable, marks, assignments..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            disabled={loading}
            className="flex-1 bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700"
          />
          <Button
            onClick={() => handleSend()}
            disabled={!input.trim() || loading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs px-4"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
