import { NextRequest, NextResponse } from 'next/server';

/**
 * API Key Authentication Middleware
 * 
 * Protects all routes except /login and public assets.
 * Accepts authentication via:
 * 1. Authorization: Bearer <API_SECRET_KEY> (for API/Siri Shortcuts)
 * 2. gatherly_session cookie (for web browsers after login)
 */

// Routes that don't require authentication
const PUBLIC_ROUTES = ['/login', '/api/auth/login', '/api/auth/logout'];

// File extensions to allow without auth (static assets)
const PUBLIC_EXTENSIONS = ['.ico', '.png', '.jpg', '.svg', '.css', '.js', '.woff', '.woff2'];

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Allow public routes
    if (PUBLIC_ROUTES.some(route => pathname === route || pathname.startsWith(route + '/'))) {
        return NextResponse.next();
    }

    // Allow static assets and Next.js internals
    if (pathname.startsWith('/_next') ||
        pathname.startsWith('/favicon') ||
        PUBLIC_EXTENSIONS.some(ext => pathname.endsWith(ext))) {
        return NextResponse.next();
    }

    const apiKey = process.env.API_SECRET_KEY;

    // If no API key is configured, allow all requests (development fallback)
    if (!apiKey) {
        console.warn('⚠️ API_SECRET_KEY not set - authentication disabled');
        return NextResponse.next();
    }

    // Check Authorization header (for API/Siri Shortcuts)
    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7);
        if (token === apiKey) {
            return NextResponse.next();
        }
    }

    // Check session cookie (for web browsers)
    const sessionCookie = request.cookies.get('gatherly_session');
    if (sessionCookie?.value === apiKey) {
        return NextResponse.next();
    }

    // Not authenticated - return appropriate response
    if (pathname.startsWith('/api')) {
        return NextResponse.json(
            { error: 'Unauthorized', message: 'Valid API key required' },
            { status: 401 }
        );
    }

    // Redirect to login page for non-API routes
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
}

export const config = {
    matcher: [
        /*
         * Match all request paths except:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         */
        '/((?!_next/static|_next/image|favicon.ico).*)',
    ],
};
