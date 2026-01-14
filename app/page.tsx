'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { SeasonSelector, RaceSelector } from '@/components/selectors';
import { Card, LoadingSpinner, EmptyState } from '@/components/ui';
import type { Meeting, Session } from '@/lib/types';
import { getMeetings, getSessions, getSessionResult, getDrivers } from '@/lib/openf1';

export default function HomePage() {
  const router = useRouter();

  // State
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [selectedMeeting, setSelectedMeeting] = useState<number | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loadingMeetings, setLoadingMeetings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load meetings when season changes
  useEffect(() => {
    if (!selectedSeason) {
      setMeetings([]);
      return;
    }

    const loadMeetings = async () => {
      setLoadingMeetings(true);
      setError(null);
      try {
        const data = await getMeetings(selectedSeason);
        // Sort by date (most recent first for current year, chronological for past)
        const sortedMeetings = data.sort((a, b) =>
          new Date(b.date_start).getTime() - new Date(a.date_start).getTime()
        );
        setMeetings(sortedMeetings);
      } catch (err) {
        setError('Failed to load races. Please try again.');
        console.error(err);
      } finally {
        setLoadingMeetings(false);
      }
    };

    loadMeetings();
  }, [selectedSeason]);

  // Handle race selection
  const handleMeetingChange = (meetingKey: number) => {
    setSelectedMeeting(meetingKey);
  };

  // Navigate to analysis
  const handleAnalyze = useCallback(() => {
    if (selectedSeason && selectedMeeting) {
      router.push(`/race?season=${selectedSeason}&meeting=${selectedMeeting}`);
    }
  }, [selectedSeason, selectedMeeting, router]);

  const selectedMeetingData = meetings.find(m => m.meeting_key === selectedMeeting);

  return (
    <div className="page">
      <div className="container">
        {/* Hero Section */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}>
            <span style={{ fontSize: '2.5rem' }}>🏎️</span>
            <h1 style={{
              background: 'linear-gradient(135deg, var(--color-f1-red) 0%, #ff4444 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              F1 Race Analyst
            </h1>
          </div>
          <p className="text-secondary" style={{ fontSize: '1.125rem', maxWidth: 600, margin: '0 auto' }}>
            Explore, analyze, and understand Formula 1 race outcomes with real data from the OpenF1 API.
          </p>
        </div>

        {/* Selector Section */}
        <Card>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            padding: 8,
          }}>
            <div>
              <h3 style={{ marginBottom: 16 }}>Select a Race to Analyze</h3>
              <div className="selector-group">
                <SeasonSelector
                  selectedSeason={selectedSeason}
                  onSeasonChange={setSelectedSeason}
                />
                <RaceSelector
                  meetings={meetings}
                  selectedMeeting={selectedMeeting}
                  onMeetingChange={handleMeetingChange}
                  loading={loadingMeetings}
                  disabled={!selectedSeason}
                />
              </div>
            </div>

            {/* Error State */}
            {error && (
              <div style={{
                padding: 16,
                background: 'rgba(255, 69, 58, 0.1)',
                borderRadius: 8,
                color: 'var(--color-error)',
              }}>
                {error}
              </div>
            )}

            {/* Selected Race Preview */}
            {selectedMeetingData && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                padding: 16,
                background: 'var(--color-surface)',
                borderRadius: 12,
              }}>
                {selectedMeetingData.circuit_image && (
                  <img
                    src={selectedMeetingData.circuit_image}
                    alt={selectedMeetingData.circuit_short_name}
                    style={{
                      width: 120,
                      height: 80,
                      objectFit: 'contain',
                      filter: 'grayscale(100%) brightness(0.3)',
                    }}
                  />
                )}
                <div style={{ flex: 1 }}>
                  <h3>{selectedMeetingData.meeting_name}</h3>
                  <p className="text-secondary">
                    {selectedMeetingData.circuit_short_name} • {selectedMeetingData.location}
                  </p>
                  <p className="text-tertiary" style={{ fontSize: '0.875rem', marginTop: 4 }}>
                    {new Date(selectedMeetingData.date_start).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                {selectedMeetingData.country_flag && (
                  <img
                    src={selectedMeetingData.country_flag}
                    alt={selectedMeetingData.country_name}
                    style={{ width: 48, borderRadius: 4 }}
                  />
                )}
              </div>
            )}

            {/* Analyze Button */}
            <button
              className="btn btn-f1 btn-lg"
              onClick={handleAnalyze}
              disabled={!selectedSeason || !selectedMeeting}
              style={{ alignSelf: 'center' }}
            >
              Start Analysis →
            </button>
          </div>
        </Card>

        {/* Race Grid */}
        {selectedSeason && meetings.length > 0 && (
          <div className="section" style={{ marginTop: 48 }}>
            <h2 style={{ marginBottom: 24 }}>{selectedSeason} Season</h2>
            <div className="grid grid-3">
              {meetings.slice(0, 12).map((meeting) => (
                <Card
                  key={meeting.meeting_key}
                  className={selectedMeeting === meeting.meeting_key ? 'selected' : ''}
                  onClick={() => handleMeetingChange(meeting.meeting_key)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {meeting.country_flag && (
                      <img
                        src={meeting.country_flag}
                        alt={meeting.country_name}
                        style={{ width: 32, borderRadius: 2 }}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {meeting.meeting_name}
                      </div>
                      <div className="text-secondary" style={{ fontSize: '0.875rem' }}>
                        {meeting.circuit_short_name}
                      </div>
                    </div>
                  </div>
                  <div className="text-tertiary" style={{ fontSize: '0.8125rem', marginTop: 8 }}>
                    {new Date(meeting.date_start).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {!selectedSeason && (
          <div style={{ marginTop: 48 }}>
            <EmptyState
              icon="📊"
              title="Select a season to get started"
              description="Choose a season from the dropdown above to browse available races."
            />
          </div>
        )}

        {/* Loading State */}
        {loadingMeetings && (
          <div className="flex items-center justify-center" style={{ marginTop: 48 }}>
            <LoadingSpinner size="lg" />
          </div>
        )}

        {/* Footer */}
        <footer style={{
          marginTop: 64,
          padding: '24px 0',
          borderTop: '1px solid var(--color-border-subtle)',
          textAlign: 'center',
        }}>
          <p className="text-tertiary" style={{ fontSize: '0.8125rem' }}>
            Powered by <a href="https://openf1.org" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-accent)' }}>OpenF1 API</a>
            {' '} • Data-grounded analysis, no speculation
          </p>
        </footer>
      </div>
    </div>
  );
}
