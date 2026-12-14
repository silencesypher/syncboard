import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { registerSchema } from '@/lib/validations';

// POST /api/auth/register  — body: { name, email, password }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);

    // 1. Validate the input (never trust what the browser sends)
    const validation = registerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.errors[0].message }, { status: 400 });
    }

    const { name, password } = validation.data;
    const email = validation.data.email.toLowerCase();

    // 2. Make sure the email isn't taken
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // 3. Hash the password — we never store the real one
    const hashedPassword = await bcrypt.hash(password, 12);

    // 4. Save the user, and only send back safe fields
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword },
      select: { id: true, name: true, email: true, image: true },
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
