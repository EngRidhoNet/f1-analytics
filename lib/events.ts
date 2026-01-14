// Race Event Detection

import type { Position, Lap, Pit, RaceControl, Stint, RaceEvent } from './types';

/**
 * Detect overtaking moves from position data
 */
export function detectOvertakes(
    positions: Position[],
    laps: Lap[]
): RaceEvent[] {
    const events: RaceEvent[] = [];

    // Group positions by timestamp (approximating by seconds)
    const positionsByTime = new Map<string, Position[]>();

    positions.forEach(p => {
        const timeKey = new Date(p.date).toISOString().slice(0, 19);
        if (!positionsByTime.has(timeKey)) {
            positionsByTime.set(timeKey, []);
        }
        positionsByTime.get(timeKey)!.push(p);
    });

    // Sort timestamps
    const sortedTimes = Array.from(positionsByTime.keys()).sort();

    // Track previous positions for each driver
    const prevPositions = new Map<number, number>();

    for (const timeKey of sortedTimes) {
        const currentPositions = positionsByTime.get(timeKey)!;

        for (const pos of currentPositions) {
            const prevPos = prevPositions.get(pos.driver_number);

            if (prevPos !== undefined && prevPos > pos.position) {
                // Driver gained positions
                const positionsGained = prevPos - pos.position;

                // Find corresponding lap number
                const posTime = new Date(pos.date).getTime();
                const relevantLaps = laps
                    .filter(l => l.driver_number === pos.driver_number)
                    .sort((a, b) =>
                        Math.abs(new Date(a.date_start).getTime() - posTime) -
                        Math.abs(new Date(b.date_start).getTime() - posTime)
                    );

                const lap = relevantLaps[0]?.lap_number || 0;

                events.push({
                    type: 'overtake',
                    lap,
                    description: `Position gain: P${prevPos} → P${pos.position}`,
                    driverNumbers: [pos.driver_number],
                    timestamp: pos.date,
                });
            }

            prevPositions.set(pos.driver_number, pos.position);
        }
    }

    return events;
}

/**
 * Detect significant pace drops
 */
export function detectPaceDrops(
    laps: Lap[],
    driverNumber: number,
    threshold: number = 2.0 // Seconds slower than average
): RaceEvent[] {
    const events: RaceEvent[] = [];
    const driverLaps = laps
        .filter(l => l.driver_number === driverNumber && l.lap_duration !== null)
        .sort((a, b) => a.lap_number - b.lap_number);

    if (driverLaps.length < 5) return events;

    // Calculate rolling average (5 lap window)
    for (let i = 5; i < driverLaps.length; i++) {
        const recentLaps = driverLaps.slice(i - 5, i);
        const avgTime = recentLaps.reduce((sum, l) => sum + (l.lap_duration || 0), 0) / 5;

        const currentLap = driverLaps[i];
        if (currentLap.lap_duration && currentLap.lap_duration > avgTime + threshold) {
            events.push({
                type: 'incident',
                lap: currentLap.lap_number,
                description: `Pace drop: ${(currentLap.lap_duration - avgTime).toFixed(2)}s slower than average`,
                driverNumbers: [driverNumber],
                timestamp: currentLap.date_start,
            });
        }
    }

    return events;
}

/**
 * Detect undercut attempts from pit stop data
 */
export function detectUndercuts(
    pits: Pit[],
    positions: Position[]
): RaceEvent[] {
    const events: RaceEvent[] = [];

    // Group pits by lap (within 2 lap window)
    const pitsByLap = new Map<number, Pit[]>();

    pits.forEach(p => {
        const lapKey = Math.floor(p.lap_number / 2) * 2;
        if (!pitsByLap.has(lapKey)) {
            pitsByLap.set(lapKey, []);
        }
        pitsByLap.get(lapKey)!.push(p);
    });

    // Check for position gains after pit stops
    for (const [lap, lapPits] of pitsByLap) {
        if (lapPits.length >= 2) {
            // Multiple drivers pitting around same lap
            lapPits.sort((a, b) => a.lap_number - b.lap_number);

            const earlyPit = lapPits[0];
            const latePit = lapPits[lapPits.length - 1];

            if (latePit.lap_number - earlyPit.lap_number <= 3) {
                // Check if early pitter gained position
                const earlyPitTime = new Date(earlyPit.date).getTime();
                const latePitTime = new Date(latePit.date).getTime();

                const earlyDriverPos = positions
                    .filter(p => p.driver_number === earlyPit.driver_number)
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

                const beforePos = earlyDriverPos.find(p => new Date(p.date).getTime() < earlyPitTime);
                const afterPos = earlyDriverPos.find(p => new Date(p.date).getTime() > latePitTime + 30000);

                if (beforePos && afterPos && afterPos.position < beforePos.position) {
                    events.push({
                        type: 'pit_stop',
                        lap: earlyPit.lap_number,
                        description: `Undercut successful: gained ${beforePos.position - afterPos.position} position(s)`,
                        driverNumbers: [earlyPit.driver_number, latePit.driver_number],
                        timestamp: earlyPit.date,
                    });
                }
            }
        }
    }

    return events;
}

/**
 * Detect safety car periods from race control
 */
export function detectSafetyCarPeriods(raceControl: RaceControl[]): RaceEvent[] {
    const events: RaceEvent[] = [];

    const scMessages = raceControl.filter(rc =>
        rc.message.includes('SAFETY CAR') ||
        rc.message.includes('VSC') ||
        rc.category === 'SafetyCar'
    );

    for (const msg of scMessages) {
        const isVSC = msg.message.includes('VSC') || msg.message.includes('VIRTUAL');

        events.push({
            type: isVSC ? 'vsc' : 'safety_car',
            lap: msg.lap_number || 0,
            description: msg.message,
            timestamp: msg.date,
        });
    }

    return events;
}

/**
 * Detect red flag periods
 */
export function detectRedFlags(raceControl: RaceControl[]): RaceEvent[] {
    const events: RaceEvent[] = [];

    const redFlagMessages = raceControl.filter(rc =>
        rc.flag === 'RED' || rc.message.includes('RED FLAG')
    );

    for (const msg of redFlagMessages) {
        events.push({
            type: 'red_flag',
            lap: msg.lap_number || 0,
            description: msg.message,
            timestamp: msg.date,
        });
    }

    return events;
}

/**
 * Get all race events sorted by lap
 */
export function getAllRaceEvents(
    positions: Position[],
    laps: Lap[],
    pits: Pit[],
    raceControl: RaceControl[]
): RaceEvent[] {
    const allEvents: RaceEvent[] = [
        ...detectSafetyCarPeriods(raceControl),
        ...detectRedFlags(raceControl),
        ...detectUndercuts(pits, positions),
    ];

    // Add pit stops as events
    for (const pit of pits) {
        allEvents.push({
            type: 'pit_stop',
            lap: pit.lap_number,
            description: pit.stop_duration ? `Pit stop: ${pit.stop_duration.toFixed(1)}s` : 'Pit stop',
            driverNumbers: [pit.driver_number],
            timestamp: pit.date,
        });
    }

    // Sort by lap number
    return allEvents.sort((a, b) => a.lap - b.lap);
}

/**
 * Summarize key race events for display
 */
export function summarizeKeyEvents(events: RaceEvent[], limit: number = 10): RaceEvent[] {
    // Prioritize safety cars, red flags, and significant pit strategies
    const priorityOrder: Record<RaceEvent['type'], number> = {
        red_flag: 1,
        safety_car: 2,
        vsc: 3,
        incident: 4,
        overtake: 5,
        pit_stop: 6,
    };

    return events
        .sort((a, b) => priorityOrder[a.type] - priorityOrder[b.type])
        .slice(0, limit);
}

/**
 * Count safety car deployments
 */
export function countSafetyCarDeployments(raceControl: RaceControl[]): { sc: number; vsc: number } {
    const scEvents = detectSafetyCarPeriods(raceControl);

    return {
        sc: scEvents.filter(e => e.type === 'safety_car').length,
        vsc: scEvents.filter(e => e.type === 'vsc').length,
    };
}

/**
 * Get tire strategy summary for a driver
 */
export function getTireStrategySummary(stints: Stint[], driverNumber: number): string {
    const driverStints = stints
        .filter(s => s.driver_number === driverNumber)
        .sort((a, b) => a.stint_number - b.stint_number);

    if (driverStints.length === 0) return 'Unknown';

    return driverStints.map(s => s.compound.charAt(0)).join('-');
}
