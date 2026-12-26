import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Expense } from '@/models';
import { requireAdmin, cleanStr } from '@/lib/auth';
import { roundMoney } from '@/lib/money';

const CATEGORIES = ['Packaging','Marketing and Advertising','Delivery Expenses','Website and Hosting','Salaries','Office Expenses','Operational Expenses','Other Expenses'] as const;

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid expense ID' }, { status: 400 });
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
    const expense = await Expense.findByIdAndUpdate(id, { title, category, amount: roundMoney(amount), date, description, paymentStatus, reference }, { new: true });
    if (!expense) return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    return NextResponse.json(expense);
  } catch (err: any) {
    console.error('Update expense error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const isAdmin = await requireAdmin(request);
    if (!isAdmin) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid expense ID' }, { status: 400 });
    await connectDB();
    const expense = await Expense.findByIdAndDelete(id);
    if (!expense) return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Delete expense error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
