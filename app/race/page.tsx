'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { SessionSelector } from '@/components/selectors';
import { Card, LoadingSpinner, ErrorState } from '@/components/ui';
import {
    RaceSummaryPanel,
    PositionChart,
    LapTimesChart,
    EventTimeline,
    PitStopAnalysis,
    DriverList,
} from '@/components/analysis';
import { WhyAnalysis } from '@/components/WhyAnalysis';
import type {
    Meeting,
    Session,
    Driver,
    SessionResult,
    Lap,
    Pit,
    Position,
    RaceControl,
    Stint,
    Weather,
    RaceEvent,
    WhyQuery,
    WhyExplanation,
} from '@/lib/types';
import {
    getMeeting,
    getSessions,
    getDrivers,
    getSessionResult,
    getLaps,
    getPitStops,
    getPositions,
    getRaceControl,
    getStints,
    getLatestWeather,
} from '@/lib/openf1';
import { getAllRaceEvents, summarizeKeyEvents } from '@/lib/events';
import { analyzeWhy } from '@/lib/whyEngine';

function RaceAnalysisContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    // URL params
    const seasonParam = searchParams.get('season');
    const meetingParam = searchParams.get('meeting');
    const sessionParam = searchParams.get('session');

    const season = seasonParam ? parseInt(seasonParam) : null;
    const meetingKey = meetingParam ? parseInt(meetingParam) : null;
    const sessionKey = sessionParam ? parseInt(sessionParam) : null;

    // State
    const [meeting, setMeeting] = useState<Meeting | null>(null);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [selectedSessionKey, setSelectedSessionKey] = useState<number | null>(sessionKey);
    const [drivers, setDrivers] = useState<Driver[]>([]);
    const [results, setResults] = useState<SessionResult[]>([]);
    const [laps, setLaps] = useState<Lap[]>([]);
    const [pits, setPits] = useState<Pit[]>([]);
    const [positions, setPositions] = useState<Position[]>([]);
    const [raceControl, setRaceControl] = useState<RaceControl[]>([]);
    const [stints, setStints] = useState<Stint[]>([]);
    const [weather, setWeather] = useState<Weather | null>(null);
    const [events, setEvents] = useState<RaceEvent[]>([]);

    const [selectedDrivers, setSelectedDrivers] = useState<number[]>([]);

    const [loadingMeeting, setLoadingMeeting] = useState(true);
    const [loadingData, setLoadingData] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Load meeting and sessions
    useEffect(() => {
        if (!meetingKey) {
            router.push('/');
            return;
        }

        const loadMeetingData = async () => {
            setLoadingMeeting(true);
            setError(null);

            try {
                const [meetingData, sessionsData] = await Promise.all([
                    getMeeting(meetingKey),
                    getSessions(meetingKey),
                ]);

                if (!meetingData) {
                    setError('Meeting not found');
                    return;
                }

                setMeeting(meetingData);
                setSessions(sessionsData);

                // Auto-select Race session if available
                const raceSession = sessionsData.find(s => s.session_name === 'Race');
                if (raceSession && !sessionKey) {
                    setSelectedSessionKey(raceSession.session_key);
                } else if (sessionKey) {
                    setSelectedSessionKey(sessionKey);
                }
            } catch (err) {
                setError('Failed to load race data');
                console.error(err);
            } finally {
                setLoadingMeeting(false);
            }
        };

        loadMeetingData();
    }, [meetingKey, sessionKey, router]);

    // Load session data when session is selected
    useEffect(() => {
        if (!selectedSessionKey) return;

        const loadSessionData = async () => {
            setLoadingData(true);
            setError(null);

            try {
                // Load data sequentially to avoid rate limiting
                // Priority 1: Essential data first
                const driversData = await getDrivers(selectedSessionKey);
                setDrivers(driversData);

                const resultsData = await getSessionResult(selectedSessionKey);
                setResults(resultsData);

                // Auto-select top 3 drivers for charts
                const top3 = resultsData
                    .filter(r => r.position <= 3)
                    .map(r => r.driver_number);
                setSelectedDrivers(top3);

                // Priority 2: Chart data
                const lapsData = await getLaps(selectedSessionKey);
                setLaps(lapsData);

                const positionsData = await getPositions(selectedSessionKey);
                setPositions(positionsData);

                // Priority 3: Supplementary data
                const pitsData = await getPitStops(selectedSessionKey);
                setPits(pitsData);

                const stintsData = await getStints(selectedSessionKey);
                setStints(stintsData);

                const raceControlData = await getRaceControl(selectedSessionKey);
                setRaceControl(raceControlData);

                const weatherData = await getLatestWeather(selectedSessionKey);
                setWeather(weatherData);

                // Compute events
                const allEvents = getAllRaceEvents(positionsData, lapsData, pitsData, raceControlData);
                setEvents(summarizeKeyEvents(allEvents));

            } catch (err) {
                console.error('Failed to load session data:', err);
                setError('Failed to load race data. The API may be rate limited. Please try again.');
            } finally {
                setLoadingData(false);
            }
        };

        loadSessionData();
    }, [selectedSessionKey]);

    // Handle session change
    const handleSessionChange = (sessionKey: number) => {
        setSelectedSessionKey(sessionKey);
        // Update URL
        const params = new URLSearchParams(searchParams);
        params.set('session', String(sessionKey));
        router.replace(`/race?${params.toString()}`);
    };

    // Handle driver selection for charts
    const handleDriverSelect = (driverNumber: number) => {
        setSelectedDrivers(prev => {
            if (prev.includes(driverNumber)) {
                return prev.filter(d => d !== driverNumber);
            }
            // Limit to 5 drivers
            if (prev.length >= 5) {
                return [...prev.slice(1), driverNumber];
            }
            return [...prev, driverNumber];
        });
    };

    // Why-Analysis handler
    const handleWhyAnalyze = useCallback(async (query: WhyQuery): Promise<WhyExplanation> => {
        return analyzeWhy(query, {
            sessionKey: selectedSessionKey!,
            laps,
            pits,
            positions,
            results,
            drivers,
            raceControl,
            stints,
        });
    }, [selectedSessionKey, laps, pits, positions, results, drivers, raceControl, stints]);

    // Get winner
    const winner = results.find(r => r.position === 1);
    const winnerDriver = winner ? drivers.find(d => d.driver_number === winner.driver_number) : undefined;

    // Loading state
    if (loadingMeeting) {
        return (
            <div className="page">
                <div className="container">
                    <div className="flex items-center justify-center" style={{ minHeight: '60vh' }}>
                        <LoadingSpinner size="lg" />
                    </div>
                </div>
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className="page">
                <div className="container">
                    <ErrorState message={error} onRetry={() => router.push('/')} />
                </div>
            </div>
        );
    }

    return (
        <div className="page">
            <div className="container">
                {/* Header */}
                <div style={{ marginBottom: 32 }}>
                    <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => router.push('/')}
                        style={{ marginBottom: 16 }}
                    >
                        ← Back to Races
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                        {meeting?.country_flag && (
                            <img
                                src={meeting.country_flag}
                                alt={meeting.country_name}
                                style={{ width: 48, borderRadius: 4 }}
                            />
                        )}
                        <div>
                            <h1>{meeting?.meeting_name}</h1>
                            <p className="text-secondary">
                                {meeting?.circuit_short_name} • {meeting?.location} • {season}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Session Tabs */}
                <div style={{ marginBottom: 24 }}>
                    <SessionSelector
                        sessions={sessions}
                        selectedSession={selectedSessionKey}
                        onSessionChange={handleSessionChange}
                        loading={loadingMeeting}
                    />
                </div>

                {/* Main Content */}
                {selectedSessionKey && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 24 }}>
                        {/* Left: Charts and Analysis */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                            {/* Position Chart */}
                            <PositionChart
                                positions={positions}
                                laps={laps}
                                drivers={drivers}
                                selectedDrivers={selectedDrivers}
                                loading={loadingData}
                            />

                            {/* Lap Times Chart */}
                            <LapTimesChart
                                laps={laps}
                                drivers={drivers}
                                selectedDrivers={selectedDrivers}
                                loading={loadingData}
                            />

                            {/* Why Analysis */}
                            <WhyAnalysis
                                sessionKey={selectedSessionKey}
                                drivers={drivers}
                                winner={winnerDriver}
                                onAnalyze={handleWhyAnalyze}
                                loading={loadingData}
                            />
                        </div>

                        {/* Right: Sidebar */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                            {/* Race Summary */}
                            <RaceSummaryPanel
                                results={results}
                                drivers={drivers}
                                raceControl={raceControl}
                                weather={weather}
                                loading={loadingData}
                            />

                            {/* Pit Stop Analysis */}
                            <PitStopAnalysis
                                pits={pits}
                                stints={stints}
                                drivers={drivers}
                                selectedDriver={selectedDrivers[0]}
                                loading={loadingData}
                            />

                            {/* Event Timeline */}
                            <EventTimeline
                                events={events}
                                loading={loadingData}
                            />

                            {/* Driver List */}
                            <Card>
                                <div style={{ marginBottom: 12 }}>
                                    <h4>Drivers</h4>
                                    <p className="text-secondary" style={{ fontSize: '0.8125rem' }}>
                                        Select up to 5 drivers to compare
                                    </p>
                                </div>
                                <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                                    <DriverList
                                        drivers={drivers}
                                        results={results}
                                        selectedDriver={selectedDrivers[0] || null}
                                        onDriverSelect={handleDriverSelect}
                                    />
                                </div>
                            </Card>
                        </div>
                    </div>
                )}

                {/* Responsive: Stack on mobile */}
                <style jsx>{`
          @media (max-width: 1024px) {
            div[style*="grid-template-columns"] {
              grid-template-columns: 1fr !important;
            }
          }
        `}</style>
            </div>
        </div>
    );
}

export default function RaceAnalysisPage() {
    return (
        <Suspense fallback={
            <div className="page">
                <div className="container">
                    <div className="flex items-center justify-center" style={{ minHeight: '60vh' }}>
                        <LoadingSpinner size="lg" />
                    </div>
                </div>
            </div>
        }>
            <RaceAnalysisContent />
        </Suspense>
    );
}
