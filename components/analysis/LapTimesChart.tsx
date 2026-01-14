'use client';

import React, { useMemo } from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
    ReferenceLine,
} from 'recharts';
import type { Lap, Driver } from '@/lib/types';
import { Card, CardHeader, LoadingSpinner } from '@/components/ui';
import { formatLapTime } from '@/lib/metrics';

interface LapTimesChartProps {
    laps: Lap[];
    drivers: Driver[];
    selectedDrivers?: number[];
    loading?: boolean;
}

interface ChartDataPoint {
    lap: number;
    [key: string]: number | undefined;
}

export function LapTimesChart({
    laps,
    drivers,
    selectedDrivers,
    loading,
}: LapTimesChartProps) {
    const { chartData, yDomain, driversInChart } = useMemo(() => {
        if (laps.length === 0) {
            return { chartData: [], yDomain: [80, 120] as [number, number], driversInChart: [] };
        }

        // Get drivers to show
        const driversToShow = selectedDrivers && selectedDrivers.length > 0
            ? drivers.filter((d) => selectedDrivers.includes(d.driver_number))
            : drivers.slice(0, 3); // Show top 3 by default for readability

        // Get valid lap times range
        const allValidTimes = laps
            .filter((l) => l.lap_duration && l.lap_duration > 0 && !l.is_pit_out_lap && l.lap_number > 1)
            .map((l) => l.lap_duration!);

        if (allValidTimes.length === 0) {
            return { chartData: [], yDomain: [80, 120] as [number, number], driversInChart: driversToShow };
        }

        const minTime = Math.min(...allValidTimes);
        const maxTime = Math.max(...allValidTimes);
        const median = allValidTimes.sort((a, b) => a - b)[Math.floor(allValidTimes.length / 2)];

        // Filter out extreme outliers for Y axis
        const yMin = Math.max(minTime - 2, median - 10);
        const yMax = Math.min(maxTime + 2, median + 15);

        // Get unique lap numbers
        const maxLap = Math.max(...laps.map((l) => l.lap_number));
        const lapNumbers = Array.from({ length: maxLap }, (_, i) => i + 1);

        // Build chart data
        const data: ChartDataPoint[] = lapNumbers.map((lap) => {
            const point: ChartDataPoint = { lap };

            for (const driver of driversToShow) {
                const lapData = laps.find(
                    (l) => l.driver_number === driver.driver_number && l.lap_number === lap
                );

                if (lapData?.lap_duration && lapData.lap_duration > 0 && lapData.lap_duration < yMax + 10) {
                    point[driver.name_acronym] = lapData.lap_duration;
                }
            }

            return point;
        });

        return {
            chartData: data,
            yDomain: [yMin, yMax] as [number, number],
            driversInChart: driversToShow,
        };
    }, [laps, drivers, selectedDrivers]);

    if (loading) {
        return (
            <Card>
                <CardHeader title="Lap Times" />
                <div className="flex items-center justify-center" style={{ height: 300 }}>
                    <LoadingSpinner size="lg" />
                </div>
            </Card>
        );
    }

    if (chartData.length === 0) {
        return (
            <Card>
                <CardHeader title="Lap Times" />
                <div className="text-center text-secondary" style={{ padding: 48 }}>
                    No lap time data available
                </div>
            </Card>
        );
    }

    const formatYAxis = (value: number) => {
        const mins = Math.floor(value / 60);
        const secs = (value % 60).toFixed(0);
        return `${mins}:${secs.padStart(2, '0')}`;
    };

    return (
        <Card>
            <CardHeader
                title="Lap Times"
                subtitle="Lap time evolution throughout the race"
            />
            <div className="chart-container lg">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
                        <XAxis
                            dataKey="lap"
                            tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                            axisLine={{ stroke: 'var(--color-border)' }}
                            tickLine={{ stroke: 'var(--color-border)' }}
                        />
                        <YAxis
                            domain={yDomain}
                            tickFormatter={formatYAxis}
                            tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                            axisLine={{ stroke: 'var(--color-border)' }}
                            tickLine={{ stroke: 'var(--color-border)' }}
                            label={{
                                value: 'Lap Time',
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
                                return [formatLapTime(value), String(name)];
                            }}
                            labelFormatter={(lap) => `Lap ${lap}`}
                        />
                        <Legend />
                        {driversInChart.map((driver, index) => (
                            <Area
                                key={driver.driver_number}
                                type="monotone"
                                dataKey={driver.name_acronym}
                                stroke={`#${driver.team_colour}`}
                                fill={`#${driver.team_colour}`}
                                fillOpacity={0.1}
                                strokeWidth={2}
                            />
                        ))}
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}
