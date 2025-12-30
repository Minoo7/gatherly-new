import { NextResponse } from 'next/server';

/**
 * POST /api/auth/logout
 * Clears the session cookie
 */
export async function POST() {
    const response = NextResponse.json({ success: true });

    // Clear the session cookie
    response.cookies.set('gatherly_session', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
    });

    return response;
}

/**
 * GET /api/auth/logout
 * Also clears the session cookie and redirects to login
 */
export async function GET() {
    const response = NextResponse.redirect(new URL('/login', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'));

    response.cookies.set('gatherly_session', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
    });

    return response;
}
