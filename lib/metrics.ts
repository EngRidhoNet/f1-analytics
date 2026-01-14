// Computed Metrics for Race Analysis

import type { Lap, Pit, Position, Interval, DriverPaceStats, PitStopAnalysis, PositionChange } from './types';

/**
 * Calculate average lap time for a driver, excluding outliers (pit laps, first lap, SC laps)
 */
export function calculateAveragePace(laps: Lap[]): number {
    const validLaps = laps.filter(lap =>
        lap.lap_duration !== null &&
        lap.lap_duration > 0 &&
        !lap.is_pit_out_lap &&
        lap.lap_number > 1 // Exclude first lap
    );

    if (validLaps.length === 0) return 0;

    // Remove outliers (laps > 1.5x median)
    const times = validLaps.map(l => l.lap_duration!).sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const filteredTimes = times.filter(t => t < median * 1.3); // 30% above median threshold

    if (filteredTimes.length === 0) return 0;

    return filteredTimes.reduce((sum, t) => sum + t, 0) / filteredTimes.length;
}

/**
 * Calculate median lap time
 */
export function calculateMedianPace(laps: Lap[]): number {
    const validLaps = laps.filter(lap =>
        lap.lap_duration !== null &&
        lap.lap_duration > 0 &&
        !lap.is_pit_out_lap
    );

    if (validLaps.length === 0) return 0;

    const times = validLaps.map(l => l.lap_duration!).sort((a, b) => a - b);
    return times[Math.floor(times.length / 2)];
}

/**
 * Calculate pace consistency (standard deviation of lap times)
 * Lower value = more consistent
 */
export function calculatePaceConsistency(laps: Lap[]): number {
    const validLaps = laps.filter(lap =>
        lap.lap_duration !== null &&
        lap.lap_duration > 0 &&
        !lap.is_pit_out_lap &&
        lap.lap_number > 1
    );

    if (validLaps.length < 3) return 0;

    const times = validLaps.map(l => l.lap_duration!);
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
    const filteredTimes = times.filter(t => t < median * 1.3);

    if (filteredTimes.length < 3) return 0;

    const mean = filteredTimes.reduce((sum, t) => sum + t, 0) / filteredTimes.length;
    const squaredDiffs = filteredTimes.map(t => Math.pow(t - mean, 2));
    const variance = squaredDiffs.reduce((sum, d) => sum + d, 0) / filteredTimes.length;

    return Math.sqrt(variance);
}

/**
 * Get comprehensive pace statistics for a driver
 */
export function getDriverPaceStats(laps: Lap[], driverNumber: number): DriverPaceStats {
    const driverLaps = laps.filter(l => l.driver_number === driverNumber);
    const validLaps = driverLaps.filter(lap =>
        lap.lap_duration !== null &&
        lap.lap_duration > 0 &&
        !lap.is_pit_out_lap
    );

    if (validLaps.length === 0) {
        return {
            driverNumber,
            averageLapTime: 0,
            medianLapTime: 0,
            fastestLap: 0,
            slowestLap: 0,
            consistency: 0,
            validLaps: 0,
        };
    }

    const times = validLaps.map(l => l.lap_duration!).sort((a, b) => a - b);

    return {
        driverNumber,
        averageLapTime: calculateAveragePace(driverLaps),
        medianLapTime: calculateMedianPace(driverLaps),
        fastestLap: times[0],
        slowestLap: times[times.length - 1],
        consistency: calculatePaceConsistency(driverLaps),
        validLaps: validLaps.length,
    };
}

/**
 * Calculate pit stop delta compared to average
 */
export function calculatePitStopDelta(pit: Pit, allPits: Pit[]): number {
    const sameLapPits = allPits.filter(p =>
        Math.abs(p.lap_number - pit.lap_number) <= 2 && // Within 2 laps
        p.driver_number !== pit.driver_number
    );

    if (sameLapPits.length === 0) return 0;

    const avgDuration = sameLapPits.reduce((sum, p) => sum + p.stop_duration, 0) / sameLapPits.length;
    return pit.stop_duration - avgDuration;
}

/**
 * Analyze pit stops for a driver
 */
export function analyzePitStops(
    pits: Pit[],
    driverNumber: number,
    positions?: Position[]
): PitStopAnalysis {
    const driverPits = pits.filter(p => p.driver_number === driverNumber);
    const allPits = pits;

    const stops = driverPits.map(pit => {
        const deltaToAverage = calculatePitStopDelta(pit, allPits);

        let positionBefore: number | undefined;
        let positionAfter: number | undefined;

        if (positions) {
            const driverPositions = positions
                .filter(p => p.driver_number === driverNumber)
                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

            const pitTime = new Date(pit.date).getTime();

            // Find position before pit
            const beforePositions = driverPositions.filter(p => new Date(p.date).getTime() < pitTime);
            if (beforePositions.length > 0) {
                positionBefore = beforePositions[beforePositions.length - 1].position;
            }

            // Find position after pit
            const afterPositions = driverPositions.filter(p => new Date(p.date).getTime() > pitTime);
            if (afterPositions.length > 0) {
                positionAfter = afterPositions[0].position;
            }
        }

        return {
            lap: pit.lap_number,
            duration: pit.stop_duration,
            deltaToAverage,
            positionBefore,
            positionAfter,
        };
    });

    return {
        driverNumber,
        stops,
        totalPitTime: driverPits.reduce((sum, p) => sum + p.stop_duration, 0),
        numberOfStops: driverPits.length,
    };
}

/**
 * Detect position changes throughout the race
 */
export function detectPositionChanges(positions: Position[], driverNumber: number): PositionChange[] {
    const driverPositions = positions
        .filter(p => p.driver_number === driverNumber)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const changes: PositionChange[] = [];

    for (let i = 1; i < driverPositions.length; i++) {
        const prev = driverPositions[i - 1];
        const curr = driverPositions[i];

        if (prev.position !== curr.position) {
            changes.push({
                driverNumber,
                fromPosition: prev.position,
                toPosition: curr.position,
                lap: 0, // Would need to correlate with lap data
                type: curr.position < prev.position ? 'gain' : 'loss',
                magnitude: Math.abs(prev.position - curr.position),
            });
        }
    }

    return changes;
}

/**
 * Calculate gap evolution between two drivers
 */
export function calculateGapEvolution(
    intervals: Interval[],
    driverNumber: number,
    compareToDriver?: number
): { time: string; gap: number }[] {
    const driverIntervals = intervals
        .filter(i => i.driver_number === driverNumber && i.gap_to_leader !== null)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return driverIntervals.map(i => ({
        time: i.date,
        gap: i.gap_to_leader!,
    }));
}

/**
 * Calculate pace delta per lap range
 */
export function calculatePaceDeltaByStint(
    laps: Lap[],
    driver1: number,
    driver2: number
): { lapRange: string; delta: number }[] {
    const d1Laps = laps.filter(l => l.driver_number === driver1);
    const d2Laps = laps.filter(l => l.driver_number === driver2);

    const results: { lapRange: string; delta: number }[] = [];
    const stintSize = 10;

    const maxLap = Math.max(
        Math.max(...d1Laps.map(l => l.lap_number)),
        Math.max(...d2Laps.map(l => l.lap_number))
    );

    for (let start = 1; start <= maxLap; start += stintSize) {
        const end = Math.min(start + stintSize - 1, maxLap);

        const d1StintLaps = d1Laps.filter(l =>
            l.lap_number >= start &&
            l.lap_number <= end &&
            l.lap_duration !== null &&
            !l.is_pit_out_lap
        );

        const d2StintLaps = d2Laps.filter(l =>
            l.lap_number >= start &&
            l.lap_number <= end &&
            l.lap_duration !== null &&
            !l.is_pit_out_lap
        );

        if (d1StintLaps.length > 0 && d2StintLaps.length > 0) {
            const d1Avg = d1StintLaps.reduce((sum, l) => sum + l.lap_duration!, 0) / d1StintLaps.length;
            const d2Avg = d2StintLaps.reduce((sum, l) => sum + l.lap_duration!, 0) / d2StintLaps.length;

            results.push({
                lapRange: `${start}-${end}`,
                delta: d1Avg - d2Avg, // Negative = driver1 faster
            });
        }
    }

    return results;
}

/**
 * Format lap time to MM:SS.mmm
 */
export function formatLapTime(seconds: number): string {
    if (!seconds || seconds <= 0) return '--:--.---';

    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toFixed(3).padStart(6, '0')}`;
}

/**
 * Format gap to seconds with sign
 */
export function formatGap(seconds: number): string {
    if (seconds === 0) return 'LEADER';
    const sign = seconds > 0 ? '+' : '';
    return `${sign}${seconds.toFixed(3)}s`;
}
