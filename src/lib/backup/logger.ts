import fs from 'fs/promises';
import path from 'path';
import { type ContentItem } from '@/lib/db/schema';

const BACKUP_DIR = process.env.BACKUP_DIR || 'backups';
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

async function ensureBackupDir() {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create backup directory:', error);
  }
}

function getBackupFilePath() {
  return path.join(BACKUP_DIR, 'content-backup.log.jsonl');
}

async function rotateLogIfNeeded(filePath: string) {
  try {
    const stats = await fs.stat(filePath);
    if (stats.size >= MAX_FILE_SIZE_BYTES) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const rotatedPath = path.join(BACKUP_DIR, `content-backup-${timestamp}.jsonl`);
      await fs.rename(filePath, rotatedPath);
    }
  } catch (error: any) {
    // Ignore error if file doesn't exist
    if (error.code !== 'ENOENT') {
        console.error('Error rotating backup log:', error);
    }
  }
}

export async function logContentCreation(item: ContentItem) {
  try {
    await ensureBackupDir();
    const filePath = getBackupFilePath();
    await rotateLogIfNeeded(filePath);

    const entry = {
      type: 'content_created',
      backupVersion: 1,
      createdAt: new Date().toISOString(),
      item,
    };

    await fs.appendFile(filePath, JSON.stringify(entry) + '\n', 'utf8');
  } catch (error) {
    // Best-effort: verify that we don't crash the app if logging fails
    console.error('Failed to log content creation backup:', error);
  }
}
