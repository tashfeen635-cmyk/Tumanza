import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Expense } from '@/models';
import { requireAdmin, cleanStr } from '@/lib/auth';
import { roundMoney } from '@/lib/money';

const CATEGORIES = [
  'Packaging','Marketing and Advertising','Delivery Expenses','Website and Hosting','Salaries','Office Expenses','Operational Expenses','Other Expenses'
] as const;

export async function GET(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    await connectDB();
    const url = new URL(request.url);
    const from = cleanStr(url.searchParams.get('from') || '', 20);
    const to = cleanStr(url.searchParams.get('to') || '', 20);
    const category = cleanStr(url.searchParams.get('category') || '', 80);
    const query: any = {};
    if (from || to) query.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    if (category) query.category = category;
    const expenses = await Expense.find(query).sort({ date: -1, createdAt: -1 }).lean();
    const total = roundMoney(expenses.reduce((s: number, e: any) => s + (Number(e.amount) || 0), 0));
    return NextResponse.json({ expenses, total, categories: CATEGORIES });
  } catch (err: any) {
    console.error('Get expenses error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const body = await request.json();
    const title = cleanStr(body.title, 200);
    const category = cleanStr(body.category, 80);
    const amount = Number(body.amount);
    const date = cleanStr(body.date, 20);
    const description = cleanStr(body.description, 2000);
    const paymentStatus = body.paymentStatus === 'Pending' ? 'Pending' : 'Paid';
    const reference = cleanStr(body.reference, 200);
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    if (!CATEGORIES.includes(category as any)) return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    if (!Number.isFinite(amount) || amount < 0) return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'Invalid date (YYYY-MM-DD required)' }, { status: 400 });
    await connectDB();
    const expense = await Expense.create({ title, category, amount: roundMoney(amount), date, description, paymentStatus, reference });
    return NextResponse.json(expense, { status: 201 });
  } catch (err: any) {
    console.error('Create expense error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
