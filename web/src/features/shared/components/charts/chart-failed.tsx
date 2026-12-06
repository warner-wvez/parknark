"use client";

/** In a chart's place when its drawing code did not load: says so and offers Try again (UI Stacks' empty state, as the search). */
import { EmptyState } from "@/vendor/uistacks/empty-state";

export function ChartFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex justify-center py-4">
      <EmptyState
        variant="error"
        title="The chart did not load"
        description="Check your connection and try again."
        primaryAction={{ label: "Try again", onClick: onRetry }}
      />
    </div>
  );
}
