import * as dotenv from 'dotenv';

// Load .env file first
dotenv.config({ path: '.env' });

import { db } from '../src/lib/db';
import { users } from '../src/lib/db/schema';
import { eq } from 'drizzle-orm';

// Debug: check DATABASE_URL
console.log('DATABASE_URL:', process.env.DATABASE_URL);


const TEST_USER_ID = '00000000-0000-0000-0000-000000000000';

async function createTestUser() {
    try {
        // Check if user exists
        const existing = await db.query.users.findFirst({
            where: eq(users.id, TEST_USER_ID as any),
        });

        if (existing) {
            console.log('Test user already exists:', existing.email);
            return;
        }

        // Create test user
        await db.insert(users).values({
            id: TEST_USER_ID as any,
            email: 'test@gatherly.local',
            name: 'Test User',
            passwordHash: 'not-a-real-hash', // Not used in dev
        });

        console.log('✅ Test user created successfully!');
        console.log('  ID:', TEST_USER_ID);
        console.log('  Email: test@gatherly.local');
    } catch (error) {
        console.error('Error creating test user:', error);
        process.exit(1);
    }

    process.exit(0);
}

createTestUser();
