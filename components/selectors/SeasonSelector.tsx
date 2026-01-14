'use client';

import React from 'react';

interface SeasonSelectorProps {
    selectedSeason: number | null;
    onSeasonChange: (season: number) => void;
    disabled?: boolean;
}

// Demo mode: limit to 2023-2025 seasons (cached locally)
const AVAILABLE_SEASONS = [2025, 2024, 2023];

export function SeasonSelector({ selectedSeason, onSeasonChange, disabled }: SeasonSelectorProps) {
    return (
        <div className="selector-wrapper">
            <label className="selector-label">Season</label>
            <select
                className="selector"
                value={selectedSeason || ''}
                onChange={(e) => onSeasonChange(Number(e.target.value))}
                disabled={disabled}
            >
                <option value="">Select Season</option>
                {AVAILABLE_SEASONS.map((year) => (
                    <option key={year} value={year}>
                        {year} Season
                    </option>
                ))}
            </select>
        </div>
    );
}
