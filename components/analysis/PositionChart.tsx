'use client';

import React, { useMemo } from 'react';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
} from 'recharts';
import type { Position, Driver, Lap } from '@/lib/types';
import { Card, CardHeader, LoadingSpinner } from '@/components/ui';

interface PositionChartProps {
    positions: Position[];
    laps: Lap[];
    drivers: Driver[];
    selectedDrivers?: number[];
    loading?: boolean;
}

interface ChartDataPoint {
    lap: number;
    [key: string]: number | undefined;
}

export function PositionChart({
    positions,
    laps,
    drivers,
    selectedDrivers,
    loading,
}: PositionChartProps) {
    const chartData = useMemo(() => {
        if (positions.length === 0 || laps.length === 0) return [];

        // Get unique lap numbers
        const maxLap = Math.max(...laps.map((l) => l.lap_number));
        const lapNumbers = Array.from({ length: maxLap }, (_, i) => i + 1);

        // Get drivers to show
        const driversToShow = selectedDrivers && selectedDrivers.length > 0
            ? drivers.filter((d) => selectedDrivers.includes(d.driver_number))
            : drivers.slice(0, 5); // Show top 5 by default

        // Build chart data
        const data: ChartDataPoint[] = lapNumbers.map((lap) => {
            const point: ChartDataPoint = { lap };

            for (const driver of driversToShow) {
                // Find position at this lap (approximate using timestamps)
                const lapData = laps.find(
                    (l) => l.driver_number === driver.driver_number && l.lap_number === lap
                );

                if (lapData) {
                    const lapTime = new Date(lapData.date_start).getTime();

                    // Find closest position entry
                    const driverPositions = positions
                        .filter((p) => p.driver_number === driver.driver_number)
                        .sort((a, b) =>
                            Math.abs(new Date(a.date).getTime() - lapTime) -
                            Math.abs(new Date(b.date).getTime() - lapTime)
                        );

                    if (driverPositions.length > 0) {
                        point[driver.name_acronym] = driverPositions[0].position;
                    }
                }
            }

            return point;
        });

        return data;
    }, [positions, laps, drivers, selectedDrivers]);

    const driversInChart = useMemo(() => {
        if (selectedDrivers && selectedDrivers.length > 0) {
            return drivers.filter((d) => selectedDrivers.includes(d.driver_number));
        }
        return drivers.slice(0, 5);
    }, [drivers, selectedDrivers]);

    if (loading) {
        return (
            <Card>
                <CardHeader title="Position Chart" />
                <div className="flex items-center justify-center" style={{ height: 300 }}>
                    <LoadingSpinner size="lg" />
                </div>
            </Card>
        );
    }

    if (chartData.length === 0) {
        return (
            <Card>
                <CardHeader title="Position Chart" />
                <div className="text-center text-secondary" style={{ padding: 48 }}>
                    No position data available
                </div>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader
                title="Position Chart"
                subtitle="Driver positions throughout the race"
            />
            <div className="chart-container lg">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
                        <XAxis
                            dataKey="lap"
                            tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                            axisLine={{ stroke: 'var(--color-border)' }}
                            tickLine={{ stroke: 'var(--color-border)' }}
                        />
                        <YAxis
                            reversed
                            domain={[1, 20]}
                            tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                            axisLine={{ stroke: 'var(--color-border)' }}
                            tickLine={{ stroke: 'var(--color-border)' }}
                            label={{
                                value: 'Position',
                                angle: -90,
                                position: 'insideLeft',
                                style: { fontSize: 12, fill: 'var(--color-text-secondary)' }
                            }}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: 'var(--color-surface-elevated)',
                                border: '1px solid var(--color-border)',
                                borderRadius: 8,
                                fontSize: 13,
                            }}
                            formatter={(value, name) => {
                                if (typeof value !== 'number') return ['--', String(name)];
                                return [`P${value}`, String(name)];
                            }}
                            labelFormatter={(lap) => `Lap ${lap}`}
                        />
                        <Legend />
                        {driversInChart.map((driver) => (
                            <Line
                                key={driver.driver_number}
                                type="monotone"
                                dataKey={driver.name_acronym}
                                stroke={`#${driver.team_colour}`}
                                strokeWidth={2}
                                dot={false}
                                activeDot={{ r: 4 }}
                            />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
