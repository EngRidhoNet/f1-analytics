'use client';

import React from 'react';
import type { Driver, SessionResult } from '@/lib/types';

interface DriverCardProps {
    driver: Driver;
    result?: SessionResult;
    selected?: boolean;
    onClick?: () => void;
}

export function DriverCard({ driver, result, selected, onClick }: DriverCardProps) {
    const positionClass =
        result?.position === 1 ? 'p1' :
            result?.position === 2 ? 'p2' :
                result?.position === 3 ? 'p3' : '';

    return (
        <div
            className={`driver-card ${selected ? 'selected' : ''}`}
            onClick={onClick}
        >
            {result && (
                <span className={`chip chip-position ${positionClass}`}>
                    P{result.position}
                </span>
            )}

            <div
                className="team-color-bar"
                style={{
                    backgroundColor: `#${driver.team_colour}`,
                    height: 36,
                }}
            />

            {driver.headshot_url ? (
                <img
                    src={driver.headshot_url}
                    alt={driver.full_name}
                    className="driver-avatar"
                />
            ) : (
                <div
                    className="driver-avatar"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1rem',
                        fontWeight: 600,
                        background: `#${driver.team_colour}20`
                    }}
                >
                    {driver.name_acronym}
                </div>
            )}

            <div className="driver-info">
                <div className="driver-name">{driver.broadcast_name}</div>
                <div className="driver-team">{driver.team_name}</div>
            </div>

            {result && result.gap_to_leader !== null && result.gap_to_leader > 0 && (
                <div className="driver-gap">+{result.gap_to_leader.toFixed(3)}s</div>
            )}

            {result?.dnf && (
                <span className="chip" style={{ background: 'var(--color-error)', color: 'white' }}>
                    DNF
                </span>
            )}
        </div>
    );
}

interface DriverListProps {
    drivers: Driver[];
    results: SessionResult[];
    selectedDriver: number | null;
    onDriverSelect: (driverNumber: number) => void;
}

export function DriverList({ drivers, results, selectedDriver, onDriverSelect }: DriverListProps) {
    // Sort by position
    const sortedDrivers = [...drivers].sort((a, b) => {
        const aResult = results.find(r => r.driver_number === a.driver_number);
        const bResult = results.find(r => r.driver_number === b.driver_number);
        return (aResult?.position || 99) - (bResult?.position || 99);
    });

    return (
        <div className="flex flex-col gap-sm">
            {sortedDrivers.map((driver) => {
                const result = results.find(r => r.driver_number === driver.driver_number);
                return (
                    <DriverCard
                        key={driver.driver_number}
                        driver={driver}
                        result={result}
                        selected={selectedDriver === driver.driver_number}
                        onClick={() => onDriverSelect(driver.driver_number)}
                    />
                );
            })}
        </div>
    );
}
