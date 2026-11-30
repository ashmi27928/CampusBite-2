import { Component, type ReactNode } from 'react'
import { ErrorState } from './States'

/** Keeps a render crash in one screen from blanking the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: unknown) { console.error('UI error', err) }
  render() {
    if (!this.state.failed) return this.props.children
    return <div className="mx-auto max-w-xl p-6"><ErrorState message="This screen hit an unexpected problem." onRetry={() => { this.setState({ failed: false }); window.location.reload() }} /></div>
  }
}
