// Server-side cache for OpenF1 API responses
// This persists data to avoid repeated API calls

import { promises as fs } from 'fs';
import path from 'path';

const CACHE_DIR = path.join(process.cwd(), '.cache', 'openf1');
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours - since historical data doesn't change

interface CacheEntry<T> {
    data: T;
    timestamp: number;
    expiresAt: number;
}

// Ensure cache directory exists
async function ensureCacheDir(): Promise<void> {
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
    } catch (error) {
        // Ignore if already exists
    }
}

// Generate cache key from URL
function getCacheKey(url: string): string {
    // Create a safe filename from URL
    return url
        .replace(/^https?:\/\//, '')
        .replace(/[^a-zA-Z0-9]/g, '_')
        .slice(0, 200); // Limit filename length
}

// Get cached data
export async function getFromCache<T>(url: string): Promise<T | null> {
    try {
        await ensureCacheDir();
        const cacheKey = getCacheKey(url);
        const cachePath = path.join(CACHE_DIR, `${cacheKey}.json`);

        const fileContent = await fs.readFile(cachePath, 'utf-8');
        const entry: CacheEntry<T> = JSON.parse(fileContent);

        // Check if expired
        if (Date.now() > entry.expiresAt) {
            // Delete expired cache
            await fs.unlink(cachePath).catch(() => { });
            return null;
        }

        return entry.data;
    } catch {
        return null;
    }
}

// Save data to cache
export async function saveToCache<T>(url: string, data: T): Promise<void> {
    try {
        await ensureCacheDir();
        const cacheKey = getCacheKey(url);
        const cachePath = path.join(CACHE_DIR, `${cacheKey}.json`);

        const entry: CacheEntry<T> = {
            data,
            timestamp: Date.now(),
            expiresAt: Date.now() + CACHE_TTL,
        };

        await fs.writeFile(cachePath, JSON.stringify(entry), 'utf-8');
    } catch (error) {
        console.error('Failed to save cache:', error);
    }
}

// Clear all cache
export async function clearCache(): Promise<void> {
    try {
        const files = await fs.readdir(CACHE_DIR);
        await Promise.all(
            files.map(file => fs.unlink(path.join(CACHE_DIR, file)).catch(() => { }))
        );
    } catch {
        // Ignore errors
    }
}

// Get cache statistics
export async function getCacheStats(): Promise<{ files: number; sizeBytes: number }> {
    try {
        const files = await fs.readdir(CACHE_DIR);
        let totalSize = 0;

        for (const file of files) {
            const stat = await fs.stat(path.join(CACHE_DIR, file));
            totalSize += stat.size;
        }

        return { files: files.length, sizeBytes: totalSize };
    } catch {
        return { files: 0, sizeBytes: 0 };
    }
}
