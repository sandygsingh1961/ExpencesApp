import { Component } from 'react';
import ErrorPage from '../pages/ErrorPage.jsx';

// Catches crashes while rendering and shows the 500 page instead of a blank screen.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    return this.state.failed ? <ErrorPage code={500} onRetry={() => window.location.assign('/dashboard')} /> : this.props.children;
  }
}
