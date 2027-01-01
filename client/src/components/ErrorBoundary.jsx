import { Component } from "react";

// Keeps the menu working when one page fails, instead of a blank screen.
class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="error-note" role="alert">
        <span>This page could not be shown.</span>
        <button type="button" className="btn-ghost" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
