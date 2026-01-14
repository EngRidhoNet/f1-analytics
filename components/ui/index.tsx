'use client';

import React from 'react';

interface LoadingSpinnerProps {
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}

export function LoadingSpinner({ size = 'md', className = '' }: LoadingSpinnerProps) {
    const sizeClass = size === 'lg' ? 'lg' : '';
    return <div className={`loading-spinner ${sizeClass} ${className}`} />;
}

interface CardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
}

export function Card({ children, className = '', onClick }: CardProps) {
    return (
        <div
            className={`card ${className}`}
            onClick={onClick}
            style={onClick ? { cursor: 'pointer' } : undefined}
        >
            {children}
        </div>
    );
}

interface CardHeaderProps {
    title: string;
    subtitle?: string;
    action?: React.ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
    return (
        <div className="card-header">
            <div>
                <h3 className="card-title">{title}</h3>
                {subtitle && <p className="card-subtitle">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

interface EmptyStateProps {
    icon?: string;
    title: string;
    description?: string;
    action?: React.ReactNode;
}

export function EmptyState({ icon = '📊', title, description, action }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center text-center" style={{ padding: '48px 24px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '16px' }}>{icon}</div>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '8px' }}>{title}</h3>
            {description && (
                <p className="text-secondary" style={{ maxWidth: '300px', marginBottom: '16px' }}>
                    {description}
                </p>
            )}
            {action}
        </div>
    );
}

interface ErrorStateProps {
    message: string;
    onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
    return (
        <div className="flex flex-col items-center justify-center text-center" style={{ padding: '48px 24px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '16px' }}>⚠️</div>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '8px', color: 'var(--color-error)' }}>
                Error Loading Data
            </h3>
            <p className="text-secondary" style={{ maxWidth: '400px', marginBottom: '16px' }}>
                {message}
            </p>
            {onRetry && (
                <button className="btn btn-secondary" onClick={onRetry}>
                    Try Again
                </button>
            )}
        </div>
    );
}

interface SkeletonProps {
    width?: string | number;
    height?: string | number;
    className?: string;
}

export function Skeleton({ width = '100%', height = 20, className = '' }: SkeletonProps) {
    return (
        <div
            className={`skeleton ${className}`}
            style={{
                width: typeof width === 'number' ? `${width}px` : width,
                height: typeof height === 'number' ? `${height}px` : height,
            }}
        />
    );
}
