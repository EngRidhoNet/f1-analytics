'use client';

import React from 'react';
import type { Session } from '@/lib/types';

interface SessionSelectorProps {
    sessions: Session[];
    selectedSession: number | null;
    onSessionChange: (sessionKey: number) => void;
    loading?: boolean;
    disabled?: boolean;
}

// Session type priority for display order
const SESSION_ORDER = ['Race', 'Sprint', 'Qualifying', 'Sprint Qualifying', 'Practice 3', 'Practice 2', 'Practice 1'];

export function SessionSelector({
    sessions,
    selectedSession,
    onSessionChange,
    loading,
    disabled,
}: SessionSelectorProps) {
    // Sort sessions by priority
    const sortedSessions = [...sessions].sort((a, b) => {
        const aIndex = SESSION_ORDER.indexOf(a.session_name);
        const bIndex = SESSION_ORDER.indexOf(b.session_name);
        return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
    });

    // Filter to show only Race and Qualifying for demo (main analysis sessions)
    const mainSessions = sortedSessions.filter(s =>
        ['Race', 'Sprint', 'Qualifying', 'Sprint Qualifying'].includes(s.session_name)
    );

    if (loading) {
        return (
            <div className="session-tabs">
                <span className="text-secondary" style={{ padding: '8px 16px' }}>Loading sessions...</span>
            </div>
        );
    }

    if (mainSessions.length === 0) {
        return null;
    }

    return (
        <div className="session-tabs">
            {mainSessions.map((session) => (
                <button
                    key={session.session_key}
                    className={`session-tab ${selectedSession === session.session_key ? 'active' : ''}`}
                    onClick={() => onSessionChange(session.session_key)}
                    disabled={disabled}
                >
                    {session.session_name}
                </button>
            ))}
        </div>
    );
}
