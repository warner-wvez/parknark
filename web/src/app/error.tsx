"use client";

/** Shown when the published numbers cannot be read (for example, out/ is missing). */
export default function ErrorView({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex h-dvh items-start justify-center bg-white px-4 pt-10">
      <div className="flex w-full max-w-md flex-col gap-3 rounded-md bg-white p-4 shadow-raised">
        <h1 className="text-title font-bold text-ink">ParkNark could not load its numbers</h1>
        <p className="text-body text-ink">
          The ticket numbers did not load, so there is nothing to show yet. Try again in a minute.
        </p>
        <button
          type="button"
          onClick={reset}
          className="pn-tap min-h-11 self-start rounded-md bg-blue px-[15px] text-ctl font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
