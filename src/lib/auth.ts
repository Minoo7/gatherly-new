import { NextRequest } from 'next/server';

export async function getUserId(req?: NextRequest): Promise<string | null> {
    // TODO: Implement actual authentication (NextAuth.js)
    // For now, return a hardcoded test user ID for development
    return "00000000-0000-0000-0000-000000000000";
}
