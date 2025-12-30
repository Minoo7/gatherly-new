import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/auth/login
 * Validates the API key and sets a session cookie
 */
export async function POST(req: NextRequest) {
    try {
        const { apiKey } = await req.json();
        const validKey = process.env.API_SECRET_KEY;

        if (!validKey) {
            return NextResponse.json(
                { error: 'Server not configured - API_SECRET_KEY missing' },
                { status: 500 }
            );
        }

        if (!apiKey || apiKey !== validKey) {
            return NextResponse.json(
                { error: 'Invalid API key' },
                { status: 401 }
            );
        }

        // Create response with session cookie
        const response = NextResponse.json({ success: true });

        // Set HTTP-only cookie
        response.cookies.set('gatherly_session', apiKey, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 30, // 30 days
            path: '/',
        });

        return response;
    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { error: 'Login failed' },
            { status: 500 }
        );
    }
}
