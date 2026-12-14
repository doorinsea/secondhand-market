import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('页面渲染出错：', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#f4f4f5] px-6 text-center">
          <p className="text-4xl">😵</p>
          <p className="text-sm font-medium text-neutral-700">页面出了点问题</p>
          <p className="max-w-xs text-xs leading-5 text-neutral-400">
            {this.state.error.message || '未知错误'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ error: null })
              window.location.reload()
            }}
            className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-black"
          >
            重新加载
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
