import { useEffect, useState } from 'react';

const REVIEW_WINDOW_MS = 2 * 60 * 60 * 1000;

function formatRemaining(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
}

export default function ReviewCountdown({ submittedAt }) {
  const [now, setNow] = useState(() => Date.now());
  const submittedTime = new Date(submittedAt || '').getTime();

  useEffect(() => {
    if (!Number.isFinite(submittedTime)) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [submittedTime]);

  if (!Number.isFinite(submittedTime)) return null;

  const remaining = submittedTime + REVIEW_WINDOW_MS - now;
  return (
    <p className="mt-2 text-sm font-medium text-gray-700">
      {remaining > 0
        ? `Review expected within 2 hours · ${formatRemaining(remaining)} remaining`
        : 'Review is taking longer than expected. Your submission is still pending.'}
    </p>
  );
}
