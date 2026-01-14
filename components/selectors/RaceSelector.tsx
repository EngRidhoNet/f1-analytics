'use client';

import React from 'react';
import type { Meeting } from '@/lib/types';

interface RaceSelectorProps {
    meetings: Meeting[];
    selectedMeeting: number | null;
    onMeetingChange: (meetingKey: number) => void;
    loading?: boolean;
    disabled?: boolean;
}

export function RaceSelector({
    meetings,
    selectedMeeting,
    onMeetingChange,
    loading,
    disabled
}: RaceSelectorProps) {
    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    return (
        <div className="selector-wrapper">
            <label className="selector-label">Race</label>
            <select
                className="selector"
                value={selectedMeeting || ''}
                onChange={(e) => onMeetingChange(Number(e.target.value))}
                disabled={disabled || loading || meetings.length === 0}
            >
                <option value="">
                    {loading ? 'Loading races...' : meetings.length === 0 ? 'Select season first' : 'Select Race'}
                </option>
                {meetings.map((meeting) => (
                    <option key={meeting.meeting_key} value={meeting.meeting_key}>
                        {meeting.meeting_name} ({formatDate(meeting.date_start)})
                    </option>
                ))}
            </select>
        </div>
    );
}
