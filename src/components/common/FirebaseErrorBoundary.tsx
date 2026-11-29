import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedPath: string | null = null;
    try {
      const parsed = JSON.parse(this.state.errorMessage) as { path?: string; error?: string };
      if (parsed.path) parsedPath = parsed.path;
    } catch {
      // Non-JSON error message
    }

    return (
      <div className="min-h-screen bg-[#FDF7FA] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#F0D6E4] rounded-3xl p-6 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF0F7] text-[#E60073] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#1D1219]">ডাটা লোড করতে সমস্যা হয়েছে</h1>
          <p className="text-sm text-[#665560] leading-relaxed">
            {parsedPath
              ? `Firestore অ্যাক্সেস অনুমোদন পাওয়া যায়নি (${parsedPath})। অনুগ্রহ করে আবার সাইন-ইন করুন অথবা Firebase Rules যাচাই করুন।`
              : 'সাময়িক ত্রুটি হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-xl brand-gradient text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>রিলোড করুন</span>
          </button>
        </div>
      </div>
    );
  }
}
