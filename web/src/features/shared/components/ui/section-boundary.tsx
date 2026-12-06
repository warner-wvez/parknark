"use client";

/**
 * Catches an error while one part of a screen draws, so that part says so and the rest of the
 * screen keeps working (the route's error.tsx is left for numbers that cannot load at all).
 * Try again draws the part again. React catches render errors only in a class component.
 */
import { Component, type ReactNode } from "react";
import { EmptyState } from "@/vendor/uistacks/empty-state";

type Props = {
  /** What the part is, for the note: "the map", "this chart". */
  name: string;
  /** Center for a full-screen part; start for a section in a column. */
  align?: "center" | "start";
  children: ReactNode;
};

export class SectionBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { name, align = "start" } = this.props;
    const note = (
      <EmptyState
        variant="error"
        align={align}
        title={`Something broke in ${name}`}
        description="The rest of the page still works."
        primaryAction={{ label: "Try again", onClick: () => this.setState({ failed: false }) }}
      />
    );
    return align === "center" ? <div className="absolute inset-0 grid place-items-center p-4">{note}</div> : note;
  }
}
