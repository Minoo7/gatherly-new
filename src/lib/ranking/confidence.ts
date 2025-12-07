/**
 * @fileoverview Ranking Confidence System
 *
 * This module provides a mathematically grounded confidence scoring system
 * for pairwise ranking. It calculates how confident we can be in an item's
 * ranking position based on the number of comparisons it has undergone.
 *
 * ## Theory
 *
 * The confidence calculation is based on Swiss tournament theory:
 * - A Swiss tournament needs approximately log2(N) rounds to reliably rank N items.
 * - Each "round" corresponds to one comparison per item.
 * - Therefore, an item needs ~log2(totalItems) comparisons for a stable ranking.
 *
 * ## References
 * - Swiss Tournament System: https://en.wikipedia.org/wiki/Swiss-system_tournament
 * - Glicko Rating System: http://www.glicko.net/glicko.html
 * - Arpad Elo's research on rating reliability
 *
 * ## Usage
 * ```typescript
 * import { calculateConfidence, getConfidenceLabel, CONFIDENCE_THRESHOLDS } from './confidence';
 *
 * const confidence = calculateConfidence(5, 20); // 5 comparisons, 20 total items
 * const label = getConfidenceLabel(confidence);  // "medium" or "high"
 * ```
 *
 * @module lib/ranking/confidence
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

/**
 * Configuration for the confidence system.
 * Adjust these values to tune the confidence calculation behavior.
 */
export const CONFIDENCE_CONFIG = {
    /**
     * Minimum required comparisons regardless of pool size.
     * Ensures small pools still require meaningful comparison counts.
     * @default 3
     */
    MIN_REQUIRED_COMPARISONS: 3,

    /**
     * Maximum required comparisons regardless of pool size.
     * Prevents unreasonably high requirements for very large pools.
     * @default 10
     */
    MAX_REQUIRED_COMPARISONS: 10,

    /**
     * Multiplier applied to log2(n) to get required comparisons.
     * Higher values = more comparisons needed for high confidence.
     * @default 1.0
     */
    LOG_MULTIPLIER: 1.0,
} as const;

/**
 * Confidence level thresholds.
 * Define the boundaries between low, medium, and high confidence.
 */
export const CONFIDENCE_THRESHOLDS = {
    /**
     * Below this value, confidence is considered "low".
     * Items with low confidence may have unstable rankings.
     * @default 0.5
     */
    LOW: 0.5,

    /**
     * At or above this value, confidence is considered "high".
     * Items with high confidence have statistically reliable rankings.
     * @default 1.0
     */
    HIGH: 1.0,
} as const;

// ============================================================================
// TYPES
// ============================================================================

/**
 * Confidence level labels for display purposes.
 */
export type ConfidenceLevel = 'low' | 'medium' | 'high';

/**
 * Full confidence result with score and metadata.
 */
export interface ConfidenceResult {
    /** Confidence score from 0.0 to 1.0+ */
    score: number;

    /** Human-readable confidence level */
    level: ConfidenceLevel;

    /** Number of comparisons the item has */
    comparisons: number;

    /** Number of comparisons needed for high confidence */
    requiredComparisons: number;

    /** Percentage representation (0-100, can exceed 100) */
    percentage: number;
}

// ============================================================================
// CORE FUNCTIONS
// ============================================================================

/**
 * Calculates the number of comparisons required for high confidence.
 *
 * Based on Swiss tournament theory: log2(N) rounds are needed to
 * reliably differentiate N items. We apply configurable bounds to
 * handle edge cases (very small or very large pools).
 *
 * @param totalItems - Total number of items in the ranking pool
 * @returns Number of comparisons required for high confidence
 *
 * @example
 * getRequiredComparisons(5)   // Returns 3 (minimum)
 * getRequiredComparisons(20)  // Returns 5 (log2(20) ≈ 4.3, rounded up)
 * getRequiredComparisons(100) // Returns 7 (log2(100) ≈ 6.6, rounded up)
 * getRequiredComparisons(1000) // Returns 10 (maximum)
 */
export function getRequiredComparisons(totalItems: number): number {
    if (totalItems < 2) {
        return 0; // No comparisons needed for 0 or 1 items
    }

    // Swiss tournament theory: log2(N) rounds needed
    const theoreticalMinimum = Math.ceil(
        Math.log2(totalItems + 1) * CONFIDENCE_CONFIG.LOG_MULTIPLIER
    );

    // Apply configurable bounds
    return Math.max(
        CONFIDENCE_CONFIG.MIN_REQUIRED_COMPARISONS,
        Math.min(theoreticalMinimum, CONFIDENCE_CONFIG.MAX_REQUIRED_COMPARISONS)
    );
}

/**
 * Calculates the confidence score for an item's ranking position.
 *
 * The score represents how confident we can be that the item is in
 * the correct relative position. A score of 1.0 means the item has
 * undergone enough comparisons for a statistically reliable ranking.
 *
 * @param comparisons - Number of comparisons the item has participated in
 * @param totalItems - Total number of items in the ranking pool
 * @returns Confidence score (0.0 to 1.0+, can exceed 1.0 for over-compared items)
 *
 * @example
 * calculateConfidence(0, 20)  // Returns 0.0
 * calculateConfidence(3, 20)  // Returns 0.6
 * calculateConfidence(5, 20)  // Returns 1.0
 * calculateConfidence(10, 20) // Returns 2.0 (over-compared)
 */
export function calculateConfidence(comparisons: number, totalItems: number): number {
    const required = getRequiredComparisons(totalItems);

    if (required === 0) {
        return 1.0; // Edge case: 0 or 1 items, always confident
    }

    return comparisons / required;
}

/**
 * Determines the confidence level label based on the score.
 *
 * @param confidence - Confidence score from calculateConfidence()
 * @returns 'low', 'medium', or 'high'
 *
 * @example
 * getConfidenceLevel(0.3)  // Returns 'low'
 * getConfidenceLevel(0.7)  // Returns 'medium'
 * getConfidenceLevel(1.0)  // Returns 'high'
 */
export function getConfidenceLevel(confidence: number): ConfidenceLevel {
    if (confidence < CONFIDENCE_THRESHOLDS.LOW) {
        return 'low';
    }
    if (confidence >= CONFIDENCE_THRESHOLDS.HIGH) {
        return 'high';
    }
    return 'medium';
}

/**
 * Gets a human-readable label for UI display.
 *
 * @param level - Confidence level from getConfidenceLevel()
 * @returns Display label string
 */
export function getConfidenceLabel(level: ConfidenceLevel): string {
    switch (level) {
        case 'low':
            return 'Low confidence';
        case 'medium':
            return 'Building confidence';
        case 'high':
            return 'High confidence';
    }
}

/**
 * Calculates full confidence result with all metadata.
 *
 * This is the main entry point for getting complete confidence
 * information about an item.
 *
 * @param comparisons - Number of comparisons the item has participated in
 * @param totalItems - Total number of items in the ranking pool
 * @returns Full confidence result object
 *
 * @example
 * const result = getConfidenceResult(5, 20);
 * // {
 * //   score: 1.0,
 * //   level: 'high',
 * //   comparisons: 5,
 * //   requiredComparisons: 5,
 * //   percentage: 100
 * // }
 */
export function getConfidenceResult(comparisons: number, totalItems: number): ConfidenceResult {
    const requiredComparisons = getRequiredComparisons(totalItems);
    const score = calculateConfidence(comparisons, totalItems);
    const level = getConfidenceLevel(score);
    const percentage = Math.round(score * 100);

    return {
        score,
        level,
        comparisons,
        requiredComparisons,
        percentage,
    };
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Checks if an item needs more comparisons for high confidence.
 *
 * @param comparisons - Number of comparisons the item has
 * @param totalItems - Total number of items in the pool
 * @returns True if item needs more comparisons
 */
export function needsMoreComparisons(comparisons: number, totalItems: number): boolean {
    return calculateConfidence(comparisons, totalItems) < CONFIDENCE_THRESHOLDS.HIGH;
}

/**
 * Calculates how many more comparisons are needed for high confidence.
 *
 * @param comparisons - Current number of comparisons
 * @param totalItems - Total number of items in the pool
 * @returns Number of additional comparisons needed (0 if already high confidence)
 */
export function comparisonsToHighConfidence(comparisons: number, totalItems: number): number {
    const required = getRequiredComparisons(totalItems);
    return Math.max(0, required - comparisons);
}
