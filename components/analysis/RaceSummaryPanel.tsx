'use client';

import React from 'react';
import type { Driver, SessionResult, RaceControl, Weather } from '@/lib/types';
import { countSafetyCarDeployments } from '@/lib/events';
import { Card, LoadingSpinner } from '@/components/ui';

interface RaceSummaryPanelProps {
    results: SessionResult[];
    drivers: Driver[];
    raceControl: RaceControl[];
    weather: Weather | null;
    loading?: boolean;
}

export function RaceSummaryPanel({
    results,
    drivers,
    raceControl,
    weather,
    loading,
}: RaceSummaryPanelProps) {
    if (loading) {
        return (
            <Card>
                <div className="flex items-center justify-center" style={{ padding: '48px' }}>
                    <LoadingSpinner size="lg" />
                </div>
            </Card>
        );
    }

    if (results.length === 0) {
        return (
            <Card>
                <div className="text-center text-secondary" style={{ padding: '48px' }}>
                    No results available
                </div>
            </Card>
        );
    }

    // Get podium - filter for valid positions 1-3 only
    const podium = results
        .filter((r) => r.position !== null && r.position >= 1 && r.position <= 3)
        .sort((a, b) => a.position - b.position);

    const getDriver = (driverNumber: number) =>
        drivers.find((d) => d.driver_number === driverNumber);

    const winner = podium[0] ? getDriver(podium[0].driver_number) : null;

    // Count SC deployments
    const scCount = countSafetyCarDeployments(raceControl);

    // Count DNFs
    const dnfCount = results.filter((r) => r.dnf).length;

    // Total laps
    const totalLaps = results[0]?.number_of_laps || 0;

    return (
        <Card>
            <div className="race-summary">
                {/* Winner */}
                {winner && (
                    <div className="race-winner">
                        <div className="race-winner-trophy">🏆</div>
                        <div className="race-winner-info">
                            <div className="race-winner-label">Winner</div>
                            <div className="race-winner-name">{winner.full_name}</div>
                            <div className="race-winner-team" style={{ color: `#${winner.team_colour}` }}>
                                {winner.team_name}
                            </div>
                        </div>
                        {winner.headshot_url && (
                            <img
                                src={winner.headshot_url}
                                alt={winner.full_name}
                                className="driver-avatar"
                                style={{ width: 64, height: 64 }}
                            />
                        )}
                    </div>
                )}

                {/* Podium */}
                <div>
                    <h4 className="mb-md">Podium</h4>
                    <div className="flex flex-col gap-sm">
                        {podium.map((result) => {
                            const driver = getDriver(result.driver_number);
                            if (!driver) return null;

                            const positionClass =
                                result.position === 1
                                    ? 'p1'
                                    : result.position === 2
                                        ? 'p2'
                                        : 'p3';

                            return (
                                <div key={result.driver_number} className="driver-card">
                                    <span className={`chip chip-position ${positionClass}`}>
                                        P{result.position}
                                    </span>
                                    <div
                                        className="team-color-bar"
                                        style={{
                                            backgroundColor: `#${driver.team_colour}`,
                                            height: 36,
                                        }}
                                    />
                                    <div className="driver-info">
                                        <div className="driver-name">{driver.broadcast_name}</div>
                                        <div className="driver-team">{driver.team_name}</div>
                                    </div>
                                    <div className="driver-gap">
                                        {typeof result.gap_to_leader === 'number' && result.gap_to_leader > 0
                                            ? `+${result.gap_to_leader.toFixed(3)}s`
                                            : ''}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="stats-grid">
                    <div className="stat-item">
                        <div className="stat-value">{totalLaps}</div>
                        <div className="stat-label">Laps</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-value">{scCount.sc}</div>
                        <div className="stat-label">Safety Cars</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-value">{scCount.vsc}</div>
                        <div className="stat-label">VSC</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-value">{dnfCount}</div>
                        <div className="stat-label">DNFs</div>
                    </div>
                </div>

                {/* Weather */}
                {weather && (
                    <div className="stat-item" style={{ marginTop: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
                            <div>
                                <span style={{ fontSize: '1.5rem' }}>🌡️</span>
                                <span style={{ marginLeft: 8, fontWeight: 600 }}>{weather.air_temperature}°C</span>
                            </div>
                            <div>
                                <span style={{ fontSize: '1.5rem' }}>🛣️</span>
                                <span style={{ marginLeft: 8, fontWeight: 600 }}>{weather.track_temperature}°C</span>
                            </div>
                            {weather.rainfall > 0 && (
                                <div>
                                    <span style={{ fontSize: '1.5rem' }}>🌧️</span>
                                    <span style={{ marginLeft: 8, fontWeight: 600 }}>Rain</span>
                                </div>
                            )}
                        </div>
                        <div className="stat-label" style={{ marginTop: 8 }}>Weather Conditions</div>
                    </div>
                )}
            </div>
        </Card>
    );
}
