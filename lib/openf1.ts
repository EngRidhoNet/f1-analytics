// OpenF1 API Client
// Uses local API proxy which handles caching and rate limiting

import type {
    Meeting,
    Session,
    Driver,
    SessionResult,
    Lap,
    Pit,
    Position,
    Interval,
    RaceControl,
    Stint,
    Weather,
} from './types';

// Use local API proxy for caching
const API_BASE_URL = '/api/openf1';

// In-memory cache for current session (avoids redundant fetches)
const memoryCache = new Map<string, { data: unknown; timestamp: number }>();
const MEMORY_CACHE_TTL = 60 * 60 * 1000; // 1 hour in memory

async function fetchFromAPI<T>(endpoint: string, params?: Record<string, string | number>): Promise<T> {
    const url = new URL(`${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}${API_BASE_URL}${endpoint}`);

    if (params) {
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                url.searchParams.append(key, String(value));
            }
        });
    }

    const cacheKey = url.pathname + url.search;

    // Check memory cache first
    const cached = memoryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < MEMORY_CACHE_TTL) {
        return cached.data as T;
    }

    // Fetch from local API proxy (which has persistent cache)
    const response = await fetch(url.toString());

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();

    // Save to memory cache
    memoryCache.set(cacheKey, { data, timestamp: Date.now() });

    return data as T;
}

// Meetings (Grand Prix weekends)
export async function getMeetings(year: number): Promise<Meeting[]> {
    return fetchFromAPI<Meeting[]>('/meetings', { year });
}

export async function getMeeting(meetingKey: number): Promise<Meeting | null> {
    const meetings = await fetchFromAPI<Meeting[]>('/meetings', { meeting_key: meetingKey });
    return meetings[0] || null;
}

// Sessions
export async function getSessions(meetingKey: number): Promise<Session[]> {
    return fetchFromAPI<Session[]>('/sessions', { meeting_key: meetingKey });
}

export async function getSession(sessionKey: number): Promise<Session | null> {
    const sessions = await fetchFromAPI<Session[]>('/sessions', { session_key: sessionKey });
    return sessions[0] || null;
}

export async function getRaceSessions(year: number): Promise<Session[]> {
    return fetchFromAPI<Session[]>('/sessions', { year, session_name: 'Race' });
}

// Drivers
export async function getDrivers(sessionKey: number): Promise<Driver[]> {
    return fetchFromAPI<Driver[]>('/drivers', { session_key: sessionKey });
}

export async function getDriver(sessionKey: number, driverNumber: number): Promise<Driver | null> {
    const drivers = await fetchFromAPI<Driver[]>('/drivers', {
        session_key: sessionKey,
        driver_number: driverNumber
    });
    return drivers[0] || null;
}

// Session Results (Final Classification)
export async function getSessionResult(sessionKey: number): Promise<SessionResult[]> {
    return fetchFromAPI<SessionResult[]>('/session_result', { session_key: sessionKey });
}

export async function getTopFinishers(sessionKey: number, topN: number = 3): Promise<SessionResult[]> {
    const results = await getSessionResult(sessionKey);
    return results.filter(r => r.position <= topN).sort((a, b) => a.position - b.position);
}

// Laps
export async function getLaps(sessionKey: number, driverNumber?: number): Promise<Lap[]> {
    const params: Record<string, string | number> = { session_key: sessionKey };
    if (driverNumber) {
        params.driver_number = driverNumber;
    }
    return fetchFromAPI<Lap[]>('/laps', params);
}

export async function getDriverLaps(sessionKey: number, driverNumber: number): Promise<Lap[]> {
    return getLaps(sessionKey, driverNumber);
}

// Pit Stops
export async function getPitStops(sessionKey: number): Promise<Pit[]> {
    return fetchFromAPI<Pit[]>('/pit', { session_key: sessionKey });
}

export async function getDriverPitStops(sessionKey: number, driverNumber: number): Promise<Pit[]> {
    return fetchFromAPI<Pit[]>('/pit', {
        session_key: sessionKey,
        driver_number: driverNumber
    });
}

// Positions
export async function getPositions(sessionKey: number): Promise<Position[]> {
    return fetchFromAPI<Position[]>('/position', { session_key: sessionKey });
}

export async function getDriverPositions(sessionKey: number, driverNumber: number): Promise<Position[]> {
    return fetchFromAPI<Position[]>('/position', {
        session_key: sessionKey,
        driver_number: driverNumber
    });
}

// Intervals (Gaps)
export async function getIntervals(sessionKey: number): Promise<Interval[]> {
    return fetchFromAPI<Interval[]>('/intervals', { session_key: sessionKey });
}

export async function getDriverIntervals(sessionKey: number, driverNumber: number): Promise<Interval[]> {
    return fetchFromAPI<Interval[]>('/intervals', {
        session_key: sessionKey,
        driver_number: driverNumber
    });
}

// Race Control (Flags, Safety Car, Incidents)
export async function getRaceControl(sessionKey: number): Promise<RaceControl[]> {
    return fetchFromAPI<RaceControl[]>('/race_control', { session_key: sessionKey });
}

export async function getSafetyCarPeriods(sessionKey: number): Promise<RaceControl[]> {
    const raceControl = await getRaceControl(sessionKey);
    return raceControl.filter(rc =>
        rc.message.includes('SAFETY CAR') ||
        rc.message.includes('VSC') ||
        rc.category === 'SafetyCar'
    );
}

// Stints (Tire Strategy)
export async function getStints(sessionKey: number): Promise<Stint[]> {
    return fetchFromAPI<Stint[]>('/stints', { session_key: sessionKey });
}

export async function getDriverStints(sessionKey: number, driverNumber: number): Promise<Stint[]> {
    return fetchFromAPI<Stint[]>('/stints', {
        session_key: sessionKey,
        driver_number: driverNumber
    });
}

// Weather
export async function getWeather(sessionKey: number): Promise<Weather[]> {
    return fetchFromAPI<Weather[]>('/weather', { session_key: sessionKey });
}

export async function getLatestWeather(sessionKey: number): Promise<Weather | null> {
    const weather = await getWeather(sessionKey);
    return weather.length > 0 ? weather[weather.length - 1] : null;
}

// Utility Functions
export function clearMemoryCache(): void {
    memoryCache.clear();
}

export function getMemoryCacheSize(): number {
    return memoryCache.size;
}
