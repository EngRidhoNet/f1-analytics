// Why-Analysis Engine - Data-grounded race outcome explanations

import type {
    WhyQuery,
    WhyExplanation,
    Factor,
    DataPoint,
    QuestionType,
    FactorType,
    ImpactLevel,
    ConfidenceLevel,
    Lap,
    Pit,
    Position,
    SessionResult,
    Driver,
    RaceControl,
    Stint,
} from './types';

import {
    calculateAveragePace,
    calculatePaceConsistency,
    analyzePitStops,
    getDriverPaceStats,
    formatLapTime,
    formatGap,
} from './metrics';

import {
    detectSafetyCarPeriods,
    countSafetyCarDeployments,
    getTireStrategySummary,
} from './events';

interface RaceData {
    sessionKey: number;
    laps: Lap[];
    pits: Pit[];
    positions: Position[];
    results: SessionResult[];
    drivers: Driver[];
    raceControl: RaceControl[];
    stints: Stint[];
}

/**
 * Main Why-Analysis Engine
 * Analyzes race data to explain outcomes with data-grounded evidence
 */
export async function analyzeWhy(
    query: WhyQuery,
    data: RaceData
): Promise<WhyExplanation> {
    // Find the driver
    const driver = findDriver(query.driver, data.drivers);

    if (!driver) {
        return createInsufficientDataResponse(
            `Could not find driver matching "${query.driver}" in this session.`
        );
    }

    const driverNumber = driver.driver_number;

    // Get driver's result
    const result = data.results.find(r => r.driver_number === driverNumber);
    if (!result) {
        return createInsufficientDataResponse(
            `No race result found for ${driver.broadcast_name}.`
        );
    }

    // Get driver's laps
    const driverLaps = data.laps.filter(l => l.driver_number === driverNumber);
    if (driverLaps.length === 0) {
        return createInsufficientDataResponse(
            `No lap data available for ${driver.broadcast_name}.`
        );
    }

    // Analyze based on question type
    switch (query.question) {
        case 'win':
            return analyzeWinReason(driver, result, data);
        case 'position':
            return analyzePositionReason(driver, result, query.targetPosition || result.position, data);
        case 'loss':
            return analyzePositionLoss(driver, result, data);
        case 'overtake':
            return analyzeOvertakeReason(driver, result, data);
        default:
            return analyzeGeneral(driver, result, data);
    }
}

/**
 * Find driver by name, acronym, or number
 */
function findDriver(query: string, drivers: Driver[]): Driver | null {
    const normalized = query.toLowerCase().trim();

    // Try exact match on acronym
    const byAcronym = drivers.find(d =>
        d.name_acronym.toLowerCase() === normalized
    );
    if (byAcronym) return byAcronym;

    // Try match on last name
    const byLastName = drivers.find(d =>
        d.last_name.toLowerCase() === normalized
    );
    if (byLastName) return byLastName;

    // Try contains match on full name
    const byFullName = drivers.find(d =>
        d.full_name.toLowerCase().includes(normalized) ||
        normalized.includes(d.last_name.toLowerCase())
    );
    if (byFullName) return byFullName;

    // Try by driver number
    const driverNum = parseInt(normalized);
    if (!isNaN(driverNum)) {
        const byNumber = drivers.find(d => d.driver_number === driverNum);
        if (byNumber) return byNumber;
    }

    return null;
}

/**
 * Analyze why a driver won the race
 */
function analyzeWinReason(
    driver: Driver,
    result: SessionResult,
    data: RaceData
): WhyExplanation {
    if (result.position !== 1) {
        return createInsufficientDataResponse(
            `${driver.broadcast_name} did not win this race (finished P${result.position}).`
        );
    }

    const factors: Factor[] = [];
    const dataPoints: DataPoint[] = [];

    const driverNumber = driver.driver_number;
    const driverLaps = data.laps.filter(l => l.driver_number === driverNumber);
    const driverPits = data.pits.filter(p => p.driver_number === driverNumber);

    // Get second place driver for comparison
    const secondPlace = data.results.find(r => r.position === 2);
    const secondDriver = secondPlace
        ? data.drivers.find(d => d.driver_number === secondPlace.driver_number)
        : null;

    // 1. Analyze pace advantage
    const winnerPace = getDriverPaceStats(data.laps, driverNumber);
    let secondPace = null;

    if (secondPlace) {
        secondPace = getDriverPaceStats(data.laps, secondPlace.driver_number);

        if (winnerPace.averageLapTime > 0 && secondPace.averageLapTime > 0) {
            const paceDelta = secondPace.averageLapTime - winnerPace.averageLapTime;

            if (paceDelta > 0.1) {
                factors.push({
                    type: 'pace_advantage',
                    impact: paceDelta > 0.3 ? 'major' : 'moderate',
                    description: `Superior race pace of ${paceDelta.toFixed(3)}s per lap on average`,
                    evidence: `Winner avg: ${formatLapTime(winnerPace.averageLapTime)}, P2 avg: ${formatLapTime(secondPace.averageLapTime)}`,
                    value: paceDelta,
                });

                dataPoints.push({
                    label: 'Pace Advantage',
                    value: `${paceDelta.toFixed(3)}s per lap`,
                    source: 'Lap times comparison',
                });
            }
        }
    }

    // 2. Analyze pit stop performance
    if (driverPits.length > 0) {
        const pitAnalysis = analyzePitStops(data.pits, driverNumber, data.positions);
        const avgStopTime = pitAnalysis.totalPitTime / pitAnalysis.numberOfStops;

        // Compare to field average
        const allPitTimes = data.pits.map(p => p.stop_duration);
        const fieldAvgPit = allPitTimes.reduce((a, b) => a + b, 0) / allPitTimes.length;

        if (avgStopTime < fieldAvgPit - 0.3) {
            const advantage = fieldAvgPit - avgStopTime;
            factors.push({
                type: 'pit_strategy',
                impact: advantage > 0.5 ? 'moderate' : 'minor',
                description: `Efficient pit stops: ${advantage.toFixed(2)}s faster than average`,
                evidence: `${pitAnalysis.numberOfStops} stop(s) averaging ${avgStopTime.toFixed(2)}s`,
                value: advantage,
            });

            dataPoints.push({
                label: 'Pit Stop Duration',
                value: avgStopTime.toFixed(2),
                unit: 's average',
                source: 'Pit data',
            });
        }
    }

    // 3. Analyze starting position
    const startPosition = getStartPosition(driverNumber, data.positions);
    if (startPosition === 1) {
        factors.push({
            type: 'start_position',
            impact: 'moderate',
            description: 'Started from pole position and maintained the lead',
            evidence: `Led from start to finish`,
        });
    } else if (startPosition && startPosition <= 3) {
        factors.push({
            type: 'start_position',
            impact: 'minor',
            description: `Strong start from P${startPosition}`,
            evidence: `Converted top-3 grid position to victory`,
        });
    }

    // 4. Analyze consistency
    if (winnerPace.consistency > 0 && winnerPace.consistency < 0.4) {
        factors.push({
            type: 'consistency',
            impact: 'minor',
            description: 'Exceptional consistency throughout the race',
            evidence: `Lap time variation of only ${winnerPace.consistency.toFixed(3)}s standard deviation`,
        });

        dataPoints.push({
            label: 'Consistency',
            value: winnerPace.consistency.toFixed(3),
            unit: 's std dev',
            source: 'Lap time analysis',
        });
    }

    // 5. Check for safety car impact
    const scCount = countSafetyCarDeployments(data.raceControl);
    if (scCount.sc > 0 || scCount.vsc > 0) {
        dataPoints.push({
            label: 'Safety Cars',
            value: `${scCount.sc} SC, ${scCount.vsc} VSC`,
            source: 'Race control',
        });
    }

    // Add final gap
    if (secondPlace && secondPlace.gap_to_leader) {
        dataPoints.push({
            label: 'Winning Gap',
            value: formatGap(secondPlace.gap_to_leader),
            source: 'Final classification',
        });
    }

    // Build summary
    let summary = '';
    if (factors.length > 0) {
        const mainFactor = factors[0];
        summary = `${driver.broadcast_name} won primarily due to ${mainFactor.description.toLowerCase()}.`;

        if (factors.length > 1) {
            summary += ` Additional contributing factors: ${factors.slice(1).map(f => f.description.toLowerCase()).join(', ')}.`;
        }
    } else {
        summary = `${driver.broadcast_name} secured the victory. Detailed analysis requires more granular data.`;
    }

    // Determine confidence
    const confidence: ConfidenceLevel =
        factors.length >= 3 ? 'high' :
            factors.length >= 1 ? 'medium' : 'low';

    return {
        summary,
        factors,
        dataPoints,
        confidence,
        insufficientData: factors.length === 0,
    };
}

/**
 * Analyze why a driver finished in a specific position
 */
function analyzePositionReason(
    driver: Driver,
    result: SessionResult,
    targetPosition: number,
    data: RaceData
): WhyExplanation {
    const factors: Factor[] = [];
    const dataPoints: DataPoint[] = [];

    const driverNumber = driver.driver_number;
    const driverLaps = data.laps.filter(l => l.driver_number === driverNumber);

    // Get pace comparison with adjacent positions
    const paceStats = getDriverPaceStats(data.laps, driverNumber);

    const positionAhead = data.results.find(r => r.position === result.position - 1);
    const positionBehind = data.results.find(r => r.position === result.position + 1);

    // Compare to position ahead
    if (positionAhead) {
        const aheadPace = getDriverPaceStats(data.laps, positionAhead.driver_number);
        const delta = paceStats.averageLapTime - aheadPace.averageLapTime;

        if (delta > 0.1) {
            const aheadDriver = data.drivers.find(d => d.driver_number === positionAhead.driver_number);
            factors.push({
                type: 'pace_advantage',
                impact: delta > 0.3 ? 'major' : 'moderate',
                description: `Pace deficit of ${delta.toFixed(3)}s per lap to P${result.position - 1}`,
                evidence: `${aheadDriver?.name_acronym || 'Driver ahead'} averaged ${formatLapTime(aheadPace.averageLapTime)} vs ${formatLapTime(paceStats.averageLapTime)}`,
                value: delta,
            });
        }
    }

    // Compare to position behind
    if (positionBehind) {
        const behindPace = getDriverPaceStats(data.laps, positionBehind.driver_number);
        const delta = behindPace.averageLapTime - paceStats.averageLapTime;

        if (delta > 0.1) {
            const behindDriver = data.drivers.find(d => d.driver_number === positionBehind.driver_number);
            factors.push({
                type: 'pace_advantage',
                impact: 'minor',
                description: `Pace advantage of ${delta.toFixed(3)}s per lap over P${result.position + 1}`,
                evidence: `Faster than ${behindDriver?.name_acronym || 'driver behind'} by ${formatLapTime(delta)} per lap`,
                value: delta,
            });
        }
    }

    // Analyze pit strategy
    const pitAnalysis = analyzePitStops(data.pits, driverNumber, data.positions);
    if (pitAnalysis.numberOfStops > 0) {
        dataPoints.push({
            label: 'Pit Stops',
            value: pitAnalysis.numberOfStops,
            unit: 'stops',
            source: 'Pit data',
        });
    }

    // Start vs finish position
    const startPosition = getStartPosition(driverNumber, data.positions);
    if (startPosition) {
        const posChange = startPosition - result.position;
        if (posChange !== 0) {
            factors.push({
                type: 'start_position',
                impact: Math.abs(posChange) >= 3 ? 'moderate' : 'minor',
                description: posChange > 0
                    ? `Gained ${posChange} position(s) from grid slot P${startPosition}`
                    : `Lost ${Math.abs(posChange)} position(s) from grid slot P${startPosition}`,
                evidence: `Started P${startPosition}, finished P${result.position}`,
                value: posChange,
            });

            dataPoints.push({
                label: 'Position Change',
                value: posChange > 0 ? `+${posChange}` : String(posChange),
                source: 'Position data',
            });
        }
    }

    // Gap to leader
    if (result.gap_to_leader && result.gap_to_leader > 0) {
        dataPoints.push({
            label: 'Gap to Winner',
            value: formatGap(result.gap_to_leader),
            source: 'Final classification',
        });
    }

    // Tire strategy
    const strategy = getTireStrategySummary(data.stints, driverNumber);
    if (strategy !== 'Unknown') {
        dataPoints.push({
            label: 'Tire Strategy',
            value: strategy,
            source: 'Stint data',
        });
    }

    // Build summary
    let summary = '';
    if (factors.length > 0) {
        summary = `${driver.broadcast_name} finished P${result.position} primarily due to ${factors[0].description.toLowerCase()}.`;
    } else {
        summary = `${driver.broadcast_name} finished P${result.position}. The available data shows a consistent race performance.`;
    }

    const confidence: ConfidenceLevel =
        factors.length >= 2 ? 'high' :
            factors.length >= 1 ? 'medium' : 'low';

    return {
        summary,
        factors,
        dataPoints,
        confidence,
        insufficientData: factors.length === 0 && dataPoints.length < 2,
    };
}

/**
 * Analyze why a driver lost positions
 */
function analyzePositionLoss(
    driver: Driver,
    result: SessionResult,
    data: RaceData
): WhyExplanation {
    const driverNumber = driver.driver_number;
    const startPosition = getStartPosition(driverNumber, data.positions);

    if (!startPosition || startPosition >= result.position) {
        return analyzePositionReason(driver, result, result.position, data);
    }

    const factors: Factor[] = [];
    const dataPoints: DataPoint[] = [];

    const positionsLost = result.position - startPosition;

    // Check for DNF
    if (result.dnf) {
        factors.push({
            type: 'incident',
            impact: 'major',
            description: 'Did Not Finish (DNF)',
            evidence: 'Retired from the race',
        });
    }

    // Analyze pit stops for issues
    const pitAnalysis = analyzePitStops(data.pits, driverNumber, data.positions);
    const fieldAvgPit = data.pits.length > 0
        ? data.pits.reduce((sum, p) => sum + p.stop_duration, 0) / data.pits.length
        : 2.5;

    for (const stop of pitAnalysis.stops) {
        if (stop.duration > fieldAvgPit + 1) {
            factors.push({
                type: 'pit_strategy',
                impact: stop.duration > fieldAvgPit + 3 ? 'major' : 'moderate',
                description: `Slow pit stop on lap ${stop.lap}`,
                evidence: `${stop.duration.toFixed(2)}s stop vs ${fieldAvgPit.toFixed(2)}s average`,
                lapNumber: stop.lap,
                value: stop.duration - fieldAvgPit,
            });
        }

        if (stop.positionBefore && stop.positionAfter && stop.positionAfter > stop.positionBefore) {
            dataPoints.push({
                label: `Lap ${stop.lap} Pit`,
                value: `P${stop.positionBefore} → P${stop.positionAfter}`,
                source: 'Position data',
            });
        }
    }

    // Analyze pace degradation
    const paceStats = getDriverPaceStats(data.laps, driverNumber);
    if (paceStats.consistency > 1.0) {
        factors.push({
            type: 'tire_degradation',
            impact: 'moderate',
            description: 'Inconsistent pace suggesting tire or car issues',
            evidence: `High lap time variation: ${paceStats.consistency.toFixed(2)}s std dev`,
        });
    }

    // Summary
    let summary = `${driver.broadcast_name} lost ${positionsLost} position(s) from P${startPosition} to P${result.position}`;

    if (factors.length > 0) {
        summary += ` due to ${factors[0].description.toLowerCase()}`;
        if (factors.length > 1) {
            summary += ` and ${factors.slice(1).map(f => f.description.toLowerCase()).join(', ')}`;
        }
        summary += '.';
    } else {
        summary += '. Insufficient data to determine specific causes.';
    }

    dataPoints.push({
        label: 'Positions Lost',
        value: positionsLost,
        source: 'Position data',
    });

    return {
        summary,
        factors,
        dataPoints,
        confidence: factors.length >= 2 ? 'high' : factors.length >= 1 ? 'medium' : 'low',
        insufficientData: factors.length === 0,
    };
}

/**
 * Analyze specific overtake
 */
function analyzeOvertakeReason(
    driver: Driver,
    result: SessionResult,
    data: RaceData
): WhyExplanation {
    // For now, provide general position change analysis
    return analyzePositionReason(driver, result, result.position, data);
}

/**
 * General race analysis
 */
function analyzeGeneral(
    driver: Driver,
    result: SessionResult,
    data: RaceData
): WhyExplanation {
    return analyzePositionReason(driver, result, result.position, data);
}

/**
 * Get driver's starting position
 */
function getStartPosition(driverNumber: number, positions: Position[]): number | null {
    const driverPositions = positions
        .filter(p => p.driver_number === driverNumber)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return driverPositions[0]?.position || null;
}

/**
 * Create insufficient data response
 */
function createInsufficientDataResponse(reason: string): WhyExplanation {
    return {
        summary: `There is not enough race data to confidently explain this outcome. ${reason}`,
        factors: [],
        dataPoints: [],
        confidence: 'low',
        insufficientData: true,
    };
}

/**
 * Parse natural language question to WhyQuery
 */
export function parseWhyQuestion(
    question: string,
    sessionKey: number
): WhyQuery {
    const normalized = question.toLowerCase().trim();

    // Extract driver name (try to find known patterns)
    let driver = '';
    let questionType: QuestionType = 'general';
    let targetPosition: number | undefined;

    // Pattern: "Why did X win?"
    const winMatch = normalized.match(/why did (\w+(?:\s+\w+)?)\s+win/);
    if (winMatch) {
        driver = winMatch[1];
        questionType = 'win';
    }

    // Pattern: "Why did X finish P2/in P2/second?"
    const posMatch = normalized.match(/why did (\w+(?:\s+\w+)?)\s+finish\s+(?:p|position\s*)(\d+|second|third|first)/i);
    if (posMatch) {
        driver = posMatch[1];
        questionType = 'position';
        const posStr = posMatch[2].toLowerCase();
        if (posStr === 'first') targetPosition = 1;
        else if (posStr === 'second') targetPosition = 2;
        else if (posStr === 'third') targetPosition = 3;
        else targetPosition = parseInt(posStr);
    }

    // Pattern: "Why did X lose positions?"
    const lossMatch = normalized.match(/why did (\w+(?:\s+\w+)?)\s+(?:lose|drop|fall)/);
    if (lossMatch) {
        driver = lossMatch[1];
        questionType = 'loss';
    }

    // Pattern: "Why was X overtaken?"
    const overtakeMatch = normalized.match(/why was (\w+(?:\s+\w+)?)\s+overtaken/);
    if (overtakeMatch) {
        driver = overtakeMatch[1];
        questionType = 'overtake';
    }

    // Fallback: just try to extract any name-like word after "why"
    if (!driver) {
        const genericMatch = normalized.match(/(?:why|how)\s+(?:did\s+)?(\w+)/);
        if (genericMatch) {
            driver = genericMatch[1];
        }
    }

    return {
        driver,
        question: questionType,
        targetPosition,
        sessionKey,
    };
}
