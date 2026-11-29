import { AlertCircle } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';

export function FirebaseSetupBanner() {
  if (isFirebaseConfigured) return null;

  return (
    <div
      role="alert"
      className="bg-[#FFF0F7] border-b border-[#F0B4D3] px-4 py-3 text-xs sm:text-sm text-[#4A2538]"
    >
      <div className="max-w-5xl mx-auto flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-[#1D1219]">
            Firebase কনফিগারেশন পাওয়া যায়নি (Setup Required)
          </p>
          <p className="leading-relaxed">
            রিয়েল অথেনটিকেশন ও Firestore ডাটাবেস চালু করতে <code className="font-mono">.env</code> ফাইলে{' '}
            <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{' '}
            <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code> এবং{' '}
            <code className="font-mono">VITE_FIREBASE_APP_ID</code> যুক্ত করুন। বিস্তারিত নির্দেশনা{' '}
            <code className="font-mono">FIREBASE_SETUP.md</code> ফাইলে দেওয়া আছে।
          </p>
        </div>
      </div>
    </div>
  );
}
