# Ranking Confidence System

This document explains the mathematically-grounded confidence scoring system used for pairwise ranking in Gatherly.

## Overview

The confidence system determines how reliable an item's ranking position is based on the number of comparisons it has undergone, relative to the total number of items in the pool.

## Theory

### Swiss Tournament Principle

The confidence calculation is based on **Swiss tournament theory**:

- A Swiss-style tournament needs approximately `log₂(N)` rounds to reliably rank `N` items.
- Each "round" corresponds to one comparison per item.
- Therefore, an item needs roughly `log₂(totalItems)` comparisons for a stable ranking.

### Why This Works

In a Swiss tournament:
- Items are paired with similarly-ranked opponents each round.
- After `log₂(N)` rounds, items have played enough diverse opponents to establish their relative position.
- This is more efficient than round-robin (which requires `N-1` games per item).

### References

- [Swiss Tournament System (Wikipedia)](https://en.wikipedia.org/wiki/Swiss-system_tournament)
- [Glicko Rating System](http://www.glicko.net/glicko.html)
- Arpad Elo's research on rating reliability (30 games for ~95% confidence in chess)

## Implementation

### Configuration

The system is configurable via `CONFIDENCE_CONFIG` in `lib/ranking/confidence.ts`:

```typescript
export const CONFIDENCE_CONFIG = {
    MIN_REQUIRED_COMPARISONS: 3,  // Minimum for small pools
    MAX_REQUIRED_COMPARISONS: 10, // Maximum for very large pools
    LOG_MULTIPLIER: 1.0,          // Multiplier on log₂(N)
};
```

### Thresholds

```typescript
export const CONFIDENCE_THRESHOLDS = {
    LOW: 0.5,   // Below 50% = "Low confidence"
    HIGH: 1.0,  // At or above 100% = "High confidence"
};
```

### Formula

```typescript
requiredComparisons = clamp(ceil(log₂(totalItems + 1)), MIN, MAX)
confidence = comparisons / requiredComparisons
```

## Examples

| Total Items | Required Comparisons | 3 comparisons | 5 comparisons | 7 comparisons |
|-------------|----------------------|---------------|---------------|---------------|
| 5           | 3 (min)              | 100% ✓        | 100% ✓        | 100% ✓        |
| 20          | 5                    | 60%           | 100% ✓        | 100% ✓        |
| 100         | 7                    | 43% Low       | 71%           | 100% ✓        |
| 500         | 9                    | 33% Low       | 56%           | 78%           |

## API Reference

### `calculateConfidence(comparisons, totalItems)`

Returns a confidence score from 0.0 to 1.0+.

### `getConfidenceLevel(confidence)`

Returns `'low'`, `'medium'`, or `'high'`.

### `getConfidenceResult(comparisons, totalItems)`

Returns a full result object with score, level, and metadata.

### `needsMoreComparisons(comparisons, totalItems)`

Returns `true` if the item hasn't reached high confidence.

## Future Improvements

To change the confidence algorithm:

1. Modify `CONFIDENCE_CONFIG` values for quick tuning.
2. Or replace the formula in `getRequiredComparisons()` and `calculateConfidence()`.

Consider implementing:
- **Glicko-style Rating Deviation (RD)**: Track uncertainty per-item that decays with games.
- **Win rate variance**: Factor in whether outcomes were decisive or close.
- **Opponent strength**: Weight comparisons by opponent ELO.
