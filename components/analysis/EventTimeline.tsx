'use client';

import React from 'react';
import type { RaceEvent } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui';

interface EventTimelineProps {
    events: RaceEvent[];
    loading?: boolean;
}

const getEventIcon = (type: RaceEvent['type']) => {
    switch (type) {
        case 'safety_car':
            return '🚗';
        case 'vsc':
            return '🟡';
        case 'red_flag':
            return '🟥';
        case 'pit_stop':
            return '🔧';
        case 'overtake':
            return '🏎️';
        case 'incident':
            return '⚠️';
        default:
            return '📍';
    }
};

const getEventDotClass = (type: RaceEvent['type']) => {
    switch (type) {
        case 'safety_car':
        case 'vsc':
            return 'safety-car';
        case 'red_flag':
            return 'red-flag';
        case 'pit_stop':
            return 'pit-stop';
        default:
            return '';
    }
};

export function EventTimeline({ events, loading }: EventTimelineProps) {
    if (loading) {
        return (
            <Card>
                <CardHeader title="Race Events" />
                <div className="text-center text-secondary" style={{ padding: 24 }}>
                    Loading events...
                </div>
            </Card>
        );
    }

    if (events.length === 0) {
        return (
            <Card>
                <CardHeader title="Race Events" />
                <div className="text-center text-secondary" style={{ padding: 24 }}>
                    No significant events recorded
                </div>
            </Card>
        );
    }

    // Limit to most important events
    const displayEvents = events.slice(0, 15);

    return (
        <Card>
            <CardHeader
                title="Race Events"
                subtitle={`${events.length} events recorded`}
            />
            <div className="timeline">
                {displayEvents.map((event, index) => (
                    <div key={index} className="timeline-item">
                        <div className={`timeline-dot ${getEventDotClass(event.type)}`} />
                        <div className="timeline-content">
                            <div className="timeline-lap">
                                <span style={{ marginRight: 8 }}>{getEventIcon(event.type)}</span>
                                Lap {event.lap}
                            </div>
                            <div className="timeline-description">{event.description}</div>
                        </div>
                    </div>
                ))}
            </div>
        </Card>
    );
}
