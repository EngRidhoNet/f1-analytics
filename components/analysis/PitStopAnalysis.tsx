'use client';

import React, { useMemo } from 'react';
import type { Pit, Driver, Stint } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui';
import { analyzePitStops } from '@/lib/metrics';

interface PitStopAnalysisProps {
    pits: Pit[];
    stints: Stint[];
    drivers: Driver[];
    selectedDriver?: number;
    loading?: boolean;
}

const getCompoundClass = (compound: string) => {
    switch (compound.toUpperCase()) {
        case 'SOFT':
            return 'soft';
        case 'MEDIUM':
            return 'medium';
        case 'HARD':
            return 'hard';
        case 'INTERMEDIATE':
            return 'inter';
        case 'WET':
            return 'wet';
        default:
            return '';
    }
};

export function PitStopAnalysis({
    pits,
    stints,
    drivers,
    selectedDriver,
    loading,
}: PitStopAnalysisProps) {
    const analysis = useMemo(() => {
        if (!selectedDriver) return null;
        return analyzePitStops(pits, selectedDriver);
    }, [pits, selectedDriver]);

    const driverStints = useMemo(() => {
        if (!selectedDriver) return [];
        return stints
            .filter((s) => s.driver_number === selectedDriver)
            .sort((a, b) => a.stint_number - b.stint_number);
    }, [stints, selectedDriver]);

    const driver = drivers.find((d) => d.driver_number === selectedDriver);

    if (loading) {
        return (
            <Card>
                <CardHeader title="Pit Stop Strategy" />
                <div className="text-center text-secondary" style={{ padding: 24 }}>
                    Loading...
                </div>
            </Card>
        );
    }

    if (!selectedDriver || !analysis) {
        return (
            <Card>
                <CardHeader title="Pit Stop Strategy" />
                <div className="text-center text-secondary" style={{ padding: 24 }}>
                    Select a driver to view pit stop analysis
                </div>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader
                title="Pit Stop Strategy"
                subtitle={driver?.broadcast_name}
            />

            {/* Tire Strategy Visualization */}
            {driverStints.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                    <h5 style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Tire Strategy
                    </h5>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {driverStints.map((stint, index) => (
                            <div
                                key={stint.stint_number}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '8px 12px',
                                    background: 'var(--color-surface)',
                                    borderRadius: 8,
                                }}
                            >
                                <span className={`chip chip-compound ${getCompoundClass(stint.compound)}`}>
                                    {stint.compound.charAt(0)}
                                </span>
                                <div style={{ fontSize: '0.8125rem' }}>
                                    <div style={{ fontWeight: 500 }}>Stint {stint.stint_number}</div>
                                    <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.75rem' }}>
                                        Laps {stint.lap_start}-{stint.lap_end}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Pit Stop Details */}
            {analysis.stops.length > 0 ? (
                <div>
                    <h5 style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Pit Stops ({analysis.numberOfStops})
                    </h5>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {analysis.stops.map((stop, index) => (
                            <div
                                key={index}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '12px',
                                    background: 'var(--color-surface)',
                                    borderRadius: 8,
                                }}
                            >
                                <div>
                                    <div style={{ fontWeight: 500 }}>Lap {stop.lap}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                        Stop {index + 1} of {analysis.numberOfStops}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{
                                        fontSize: '1.125rem',
                                        fontWeight: 600,
                                        fontVariantNumeric: 'tabular-nums',
                                    }}>
                                        {stop.duration ? `${stop.duration.toFixed(2)}s` : 'N/A'}
                                    </div>
                                    {stop.deltaToAverage !== 0 && (
                                        <div style={{
                                            fontSize: '0.75rem',
                                            color: stop.deltaToAverage < 0 ? 'var(--color-success)' : 'var(--color-error)',
                                        }}>
                                            {stop.deltaToAverage > 0 ? '+' : ''}{stop.deltaToAverage.toFixed(2)}s vs avg
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Total Pit Time */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: 12,
                            padding: '12px',
                            background: 'var(--color-surface)',
                            borderRadius: 8,
                            fontWeight: 500,
                        }}
                    >
                        <span>Total Pit Time</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {analysis.totalPitTime.toFixed(2)}s
                        </span>
                    </div>
                </div>
            ) : (
                <div className="text-center text-secondary" style={{ padding: 24 }}>
                    No pit stop data available
                </div>
            )}
        </Card>
    );
}
