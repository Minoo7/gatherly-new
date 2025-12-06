import fs from 'fs/promises';
import path from 'path';
import { db } from '../src/lib/db';
import { contentItems } from '../src/lib/db/schema';
import { eq } from 'drizzle-orm';

const BACKUP_DIR = process.env.BACKUP_DIR || 'backups';

async function restore() {
    console.log(`Scanning backups in ${BACKUP_DIR}...`);
    
    let files;
    try {
        files = await fs.readdir(BACKUP_DIR);
    } catch (e) {
        console.error(`Could not read backup directory: ${e}`);
        return;
    }

    const logFiles = files.filter(f => f.endsWith('.jsonl')).sort();
    
    if (logFiles.length === 0) {
        console.log('No backup files found.');
        return;
    }

    console.log(`Found ${logFiles.length} backup files.`);

    let restoredCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const file of logFiles) {
        console.log(`Processing ${file}...`);
        const filePath = path.join(BACKUP_DIR, file);
        const content = await fs.readFile(filePath, 'utf8');
        const lines = content.split('\n');

        for (const line of lines) {
            if (!line.trim()) continue;

            try {
                const entry = JSON.parse(line);
                if (entry.type !== 'content_created' || !entry.item) {
                    continue;
                }

                const item = entry.item;
                
                // Convert date strings back to Date objects
                // List of date fields from schema
                const dateFields = ['createdAt', 'updatedAt', 'consumedAt', 'topTierSince', 'archivedAt', 'lastCompared', 'lastSynced'];
                
                for (const field of dateFields) {
                    if (item[field]) {
                        item[field] = new Date(item[field]);
                    }
                }

                // Check if exists
                const existing = await db.query.contentItems.findFirst({
                    where: eq(contentItems.id, item.id),
                });

                if (existing) {
                    skippedCount++;
                } else {
                    try {
                        await db.insert(contentItems).values(item);
                        restoredCount++;
                        console.log(`Restored item: ${item.title} (${item.id})`);
                    } catch (insertError) {
                         console.error(`Failed to insert item ${item.id}:`, insertError);
                         errorCount++;
                    }
                }

            } catch (err) {
                console.error(`Error processing line in ${file}:`, err);
                errorCount++;
            }
        }
    }

    console.log('--- Restore Complete ---');
    console.log(`Restored: ${restoredCount}`);
    console.log(`Skipped: ${skippedCount}`);
    console.log(`Errors: ${errorCount}`);
}

restore().catch(console.error).then(() => process.exit(0));
