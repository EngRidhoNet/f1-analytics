// Script to pre-fetch all OpenF1 data and save locally
// Run with: npx tsx scripts/fetch-data.ts

import { promises as fs } from 'fs';
import path from 'path';

const API_BASE_URL = 'https://api.openf1.org/v1';
const DATA_DIR = path.join(process.cwd(), 'data', 'openf1');

// Seasons to fetch
const SEASONS = [2023, 2024, 2025];

// Delay between requests to avoid rate limiting
const DELAY_MS = 500;

async function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function ensureDir(dir: string): Promise<void> {
    await fs.mkdir(dir, { recursive: true });
}

async function fetchWithRetry<T>(url: string, retries = 5): Promise<T> {
    for (let attempt = 0; attempt < retries; attempt++) {
        try {
            console.log(`  Fetching: ${url}`);
            const response = await fetch(url);

            if (response.status === 429) {
                const waitTime = 5000 * (attempt + 1);
                console.log(`  Rate limited, waiting ${waitTime}ms...`);
                await delay(waitTime);
                continue;
            }

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            if (attempt === retries - 1) throw error;
            await delay(2000 * (attempt + 1));
        }
    }
    throw new Error('Max retries exceeded');
}

async function saveData(filename: string, data: unknown): Promise<void> {
    const filepath = path.join(DATA_DIR, filename);
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
    console.log(`  Saved: ${filename}`);
}

async function fetchMeetings(year: number): Promise<any[]> {
    const data = await fetchWithRetry<any[]>(`${API_BASE_URL}/meetings?year=${year}`);
    await saveData(`meetings_${year}.json`, data);
    return data;
}

async function fetchSessions(meetingKey: number): Promise<any[]> {
    const data = await fetchWithRetry<any[]>(`${API_BASE_URL}/sessions?meeting_key=${meetingKey}`);
    return data;
}

async function fetchSessionData(sessionKey: number, sessionName: string): Promise<void> {
    const sessionDir = path.join(DATA_DIR, 'sessions', String(sessionKey));
    await ensureDir(sessionDir);

    // Fetch all data for this session
    const endpoints = [
        { name: 'drivers', url: `/drivers?session_key=${sessionKey}` },
        { name: 'session_result', url: `/session_result?session_key=${sessionKey}` },
        { name: 'laps', url: `/laps?session_key=${sessionKey}` },
        { name: 'pit', url: `/pit?session_key=${sessionKey}` },
        { name: 'position', url: `/position?session_key=${sessionKey}` },
        { name: 'race_control', url: `/race_control?session_key=${sessionKey}` },
        { name: 'stints', url: `/stints?session_key=${sessionKey}` },
        { name: 'weather', url: `/weather?session_key=${sessionKey}` },
    ];

    for (const endpoint of endpoints) {
        try {
            const data = await fetchWithRetry(`${API_BASE_URL}${endpoint.url}`);
            await fs.writeFile(
                path.join(sessionDir, `${endpoint.name}.json`),
                JSON.stringify(data, null, 2)
            );
            console.log(`    ✓ ${endpoint.name}`);
            await delay(DELAY_MS);
        } catch (error) {
            console.log(`    ✗ ${endpoint.name} - Failed`);
        }
    }
}

async function main() {
    console.log('🏎️  OpenF1 Data Fetcher\n');
    await ensureDir(DATA_DIR);
    await ensureDir(path.join(DATA_DIR, 'sessions'));

    for (const year of SEASONS) {
        console.log(`\n📅 Fetching ${year} season...`);

        try {
            const meetings = await fetchMeetings(year);
            console.log(`  Found ${meetings.length} meetings\n`);
            await delay(DELAY_MS);

            for (const meeting of meetings) {
                console.log(`\n🏁 ${meeting.meeting_name} (${meeting.country_name})`);

                try {
                    const sessions = await fetchSessions(meeting.meeting_key);
                    await saveData(`sessions_${meeting.meeting_key}.json`, sessions);
                    await delay(DELAY_MS);

                    // Only fetch Race session data (to save time and avoid rate limits)
                    const raceSession = sessions.find((s: any) => s.session_name === 'Race');
                    if (raceSession) {
                        console.log(`  📊 Fetching Race session data (key: ${raceSession.session_key})...`);
                        await fetchSessionData(raceSession.session_key, 'Race');
                    }
                } catch (error) {
                    console.log(`  ✗ Failed to fetch sessions`);
                }
            }
        } catch (error) {
            console.log(`  ✗ Failed to fetch ${year} meetings`);
        }
    }

    console.log('\n✅ Done!');
}

main().catch(console.error);
