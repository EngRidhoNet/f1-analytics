// OpenF1 API Proxy Route with Persistent Caching & Offline Mode
// Prioritizes local JSON files from data/openf1/, then persistent cache, then live API

import { NextRequest, NextResponse } from 'next/server';
import { getFromCache, saveToCache } from '@/lib/cache';
import { promises as fs } from 'fs';
import path from 'path';

const OPENF1_BASE_URL = 'https://api.openf1.org/v1';
const DATA_DIR = path.join(process.cwd(), 'data', 'openf1');

// Rate limiting: track last request time
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 300; // 300ms between requests

async function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Try to get data from local "Offline Mode" storage
async function getOfflineData(endpoint: string, searchParams: URLSearchParams): Promise<unknown | null> {
    try {
        // Case 1: Meetings (/meetings?year=2023)
        if (endpoint === '/meetings') {
            const year = searchParams.get('year');
            if (year) {
                const filePath = path.join(DATA_DIR, `meetings_${year}.json`);
                // Check if file exists
                await fs.access(filePath);
                const content = await fs.readFile(filePath, 'utf-8');
                return JSON.parse(content);
            }
        }

        // Case 2: Sessions (/sessions?meeting_key=1219)
        if (endpoint === '/sessions') {
            const meetingKey = searchParams.get('meeting_key');
            if (meetingKey) {
                const filePath = path.join(DATA_DIR, `sessions_${meetingKey}.json`);
                await fs.access(filePath);
                const content = await fs.readFile(filePath, 'utf-8');
                return JSON.parse(content);
            }
        }

        // Case 3: Session Data (/drivers?session_key=9158)
        const sessionKey = searchParams.get('session_key');
        if (sessionKey) {
            // Endpoint name (e.g., 'drivers', 'laps') is stripped of leading slash
            const resourceName = endpoint.replace(/^\//, '');
            const filePath = path.join(DATA_DIR, 'sessions', sessionKey, `${resourceName}.json`);
            await fs.access(filePath);
            const content = await fs.readFile(filePath, 'utf-8');
            return JSON.parse(content);
        }

        return null;
    } catch (error) {
        // File not found or other error - treat as cache miss
        return null;
    }
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    try {
        const { path: urlPath } = await params;
        const endpoint = '/' + urlPath.join('/');
        const searchParams = request.nextUrl.searchParams;
        const queryString = searchParams.toString();
        const fullUrl = `${OPENF1_BASE_URL}${endpoint}${queryString ? '?' + queryString : ''}`;

        // 1. Check Offline Data (Pre-fetched JSONs)
        // This is the "Offline Mode" requested by user
        const offlineData = await getOfflineData(endpoint, searchParams);
        if (offlineData) {
            console.log(`[OFFLINE HIT] ${endpoint}?${queryString}`);
            return NextResponse.json(offlineData, {
                headers: {
                    'X-DataSource': 'Local-File',
                    'Cache-Control': 'public, s-maxage=31536000', // 1 year (static data)
                },
            });
        }

        // 2. Check Persistent Cache (Previously fetched dynamic requests)
        const cached = await getFromCache(fullUrl);
        if (cached !== null) {
            console.log(`[CACHE HIT] ${endpoint}`);
            return NextResponse.json(cached, {
                headers: {
                    'X-Cache': 'HIT',
                    'Cache-Control': 'public, s-maxage=86400', // 24 hours
                },
            });
        }

        console.log(`[API FETCH] ${endpoint} - Fetching from live API...`);

        // Rate limiting: ensure minimum interval between requests
        const now = Date.now();
        const timeSinceLastRequest = now - lastRequestTime;
        if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
            await delay(MIN_REQUEST_INTERVAL - timeSinceLastRequest);
        }
        lastRequestTime = Date.now();

        // Fetch from OpenF1 API with retry
        let data: unknown = null;
        let lastError: Error | null = null;

        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                const response = await fetch(fullUrl, {
                    headers: { 'Accept': 'application/json' },
                });

                if (response.status === 429) {
                    // Rate limited - wait and retry
                    const waitTime = 2000 * Math.pow(2, attempt);
                    console.warn(`Rate limited, waiting ${waitTime}ms...`);
                    await delay(waitTime);
                    continue;
                }

                if (!response.ok) {
                    throw new Error(`OpenF1 API error: ${response.status} ${response.statusText}`);
                }

                data = await response.json();
                break;
            } catch (err) {
                lastError = err as Error;
                if (attempt < 2) {
                    await delay(1000 * Math.pow(2, attempt));
                }
            }
        }

        if (data === null) {
            return NextResponse.json(
                { error: lastError?.message || 'Failed to fetch data from OpenF1 API' },
                { status: 500 }
            );
        }

        // Save to persistent cache (for future use)
        await saveToCache(fullUrl, data);
        console.log(`[CACHE SAVED] ${endpoint}`);

        return NextResponse.json(data, {
            headers: {
                'X-Cache': 'MISS',
                'Cache-Control': 'public, s-maxage=86400', // 24 hours
            },
        });
    } catch (error) {
        console.error('OpenF1 API proxy error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch data from OpenF1 API' },
            { status: 500 }
        );
    }
}
