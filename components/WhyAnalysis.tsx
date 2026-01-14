'use client';

import React, { useState, useCallback } from 'react';
import type { WhyExplanation, WhyQuery, Factor, Driver } from '@/lib/types';
import { Card, CardHeader, LoadingSpinner } from '@/components/ui';

interface WhyAnalysisProps {
    sessionKey: number;
    drivers: Driver[];
    winner?: Driver;
    onAnalyze: (query: WhyQuery) => Promise<WhyExplanation>;
    loading?: boolean;
}

const TEMPLATE_QUESTIONS = [
    { label: 'Why did the winner win?', type: 'win' as const, useWinner: true },
    { label: 'Why did P2 finish second?', type: 'position' as const, position: 2 },
    { label: 'Explain P3 result', type: 'position' as const, position: 3 },
];

const getFactorIcon = (type: Factor['type']) => {
    switch (type) {
        case 'pit_strategy':
        case 'undercut':
        case 'overcut':
            return '🔧';
        case 'pace_advantage':
            return '⚡';
        case 'start_position':
            return '🏁';
        case 'overtake':
            return '🏎️';
        case 'incident':
            return '⚠️';
        case 'tire_degradation':
            return '🛞';
        case 'safety_car':
            return '🚗';
        case 'consistency':
            return '📊';
        default:
            return '📍';
    }
};

export function WhyAnalysis({
    sessionKey,
    drivers,
    winner,
    onAnalyze,
    loading: externalLoading,
}: WhyAnalysisProps) {
    const [question, setQuestion] = useState('');
    const [result, setResult] = useState<WhyExplanation | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleAnalyze = useCallback(async () => {
        if (!question.trim()) return;

        setLoading(true);
        setError(null);

        try {
            // Parse the question to create a query
            const query: WhyQuery = parseQuestion(question, sessionKey, drivers);
            const explanation = await onAnalyze(query);
            setResult(explanation);
        } catch (err) {
            setError('Failed to analyze. Please try again.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [question, sessionKey, drivers, onAnalyze]);

    const handleTemplateClick = useCallback(async (template: typeof TEMPLATE_QUESTIONS[0]) => {
        let driverName = '';

        if (template.useWinner && winner) {
            driverName = winner.name_acronym;
        } else if (template.position) {
            // We'd need results to get the driver at that position
            // For now, just set a generic question
            driverName = `P${template.position}`;
        }

        const questionText = template.type === 'win'
            ? `Why did ${driverName} win?`
            : `Why did ${driverName} finish ${template.position === 2 ? 'second' : 'third'}?`;

        setQuestion(questionText);

        // Auto-execute for template questions
        if (winner && template.useWinner) {
            setLoading(true);
            setError(null);

            try {
                const query: WhyQuery = {
                    driver: winner.name_acronym,
                    driverNumber: winner.driver_number,
                    question: template.type,
                    targetPosition: template.position,
                    sessionKey,
                };
                const explanation = await onAnalyze(query);
                setResult(explanation);
            } catch (err) {
                setError('Failed to analyze. Please try again.');
            } finally {
                setLoading(false);
            }
        }
    }, [winner, sessionKey, onAnalyze]);

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleAnalyze();
        }
    };

    return (
        <div className="why-analysis">
            <CardHeader
                title="Why Analysis"
                subtitle="Ask data-grounded questions about the race outcome"
            />

            {/* Question Templates */}
            <div className="why-templates">
                {TEMPLATE_QUESTIONS.map((template, index) => (
                    <button
                        key={index}
                        className="why-template-btn"
                        onClick={() => handleTemplateClick(template)}
                        disabled={loading || externalLoading}
                    >
                        {template.label}
                    </button>
                ))}
            </div>

            {/* Question Input */}
            <div className="why-input-wrapper">
                <input
                    type="text"
                    className="why-input"
                    placeholder="Ask a question, e.g., 'Why did Verstappen win?'"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={loading || externalLoading}
                />
                <button
                    className="btn btn-f1"
                    onClick={handleAnalyze}
                    disabled={loading || externalLoading || !question.trim()}
                >
                    {loading ? <LoadingSpinner size="sm" /> : 'Analyze'}
                </button>
            </div>

            {/* Error State */}
            {error && (
                <div style={{
                    padding: 16,
                    background: 'rgba(255, 69, 58, 0.1)',
                    borderRadius: 8,
                    color: 'var(--color-error)',
                    marginBottom: 16,
                }}>
                    {error}
                </div>
            )}

            {/* Loading State */}
            {loading && (
                <div className="why-result">
                    <div className="flex items-center justify-center" style={{ padding: 48 }}>
                        <LoadingSpinner size="lg" />
                    </div>
                </div>
            )}

            {/* Result */}
            {result && !loading && (
                <div className="why-result">
                    {result.insufficientData ? (
                        <div className="why-insufficient">
                            <div className="why-insufficient-icon">📊</div>
                            <p>{result.summary}</p>
                        </div>
                    ) : (
                        <>
                            {/* Confidence Badge */}
                            <div style={{ marginBottom: 16 }}>
                                <span className={`confidence-badge ${result.confidence}`}>
                                    {result.confidence === 'high' ? '✓ ' : result.confidence === 'medium' ? '○ ' : '△ '}
                                    {result.confidence} confidence
                                </span>
                            </div>

                            {/* Summary */}
                            <p className="why-summary">{result.summary}</p>

                            {/* Factors */}
                            {result.factors.length > 0 && (
                                <div className="why-factors">
                                    <h5 style={{
                                        fontSize: '0.75rem',
                                        color: 'var(--color-text-secondary)',
                                        marginBottom: 12,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.05em',
                                    }}>
                                        Contributing Factors
                                    </h5>
                                    {result.factors.map((factor, index) => (
                                        <div key={index} className="why-factor">
                                            <div className={`why-factor-icon ${factor.impact}`}>
                                                {getFactorIcon(factor.type)}
                                            </div>
                                            <div className="why-factor-content">
                                                <div className="why-factor-title">{factor.description}</div>
                                                <div className="why-factor-evidence">{factor.evidence}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Data Points */}
                            {result.dataPoints.length > 0 && (
                                <div className="why-data-points">
                                    {result.dataPoints.map((point, index) => (
                                        <div key={index} className="why-data-point">
                                            <div className="why-data-value">
                                                {point.value}
                                                {point.unit && <span style={{ fontSize: '0.75rem', marginLeft: 2 }}>{point.unit}</span>}
                                            </div>
                                            <div className="why-data-label">{point.label}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

// Helper to parse natural language question
function parseQuestion(question: string, sessionKey: number, drivers: Driver[]): WhyQuery {
    const normalized = question.toLowerCase().trim();

    let driver = '';
    let driverNumber: number | undefined;
    let questionType: WhyQuery['question'] = 'general';
    let targetPosition: number | undefined;

    // Try to find a driver name in the question
    for (const d of drivers) {
        const nameLower = d.last_name.toLowerCase();
        const acronymLower = d.name_acronym.toLowerCase();

        if (normalized.includes(nameLower) || normalized.includes(acronymLower)) {
            driver = d.name_acronym;
            driverNumber = d.driver_number;
            break;
        }
    }

    // Determine question type
    if (normalized.includes('win') || normalized.includes('won')) {
        questionType = 'win';
    } else if (normalized.includes('finish') || normalized.includes('p2') || normalized.includes('p3') || normalized.includes('second') || normalized.includes('third')) {
        questionType = 'position';
        if (normalized.includes('second') || normalized.includes('p2')) targetPosition = 2;
        if (normalized.includes('third') || normalized.includes('p3')) targetPosition = 3;
    } else if (normalized.includes('lose') || normalized.includes('lost') || normalized.includes('drop')) {
        questionType = 'loss';
    } else if (normalized.includes('overtake') || normalized.includes('overtaken') || normalized.includes('pass')) {
        questionType = 'overtake';
    }

    return {
        driver,
        driverNumber,
        question: questionType,
        targetPosition,
        sessionKey,
    };
}
