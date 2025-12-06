import { db } from '../src/lib/db';
import { sql } from 'drizzle-orm';

async function enableExtensions() {
    try {
        console.log('Enabling PostgreSQL extensions for search...');

        // Enable pg_trgm for fuzzy search
        await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
        console.log('✓ pg_trgm extension enabled');

        // Enable vector extension (for embeddings)
        await db.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
        console.log('✓ vector extension enabled');

        console.log('\nAll search extensions enabled successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error enabling extensions:', error);
        process.exit(1);
    }
}

enableExtensions();
