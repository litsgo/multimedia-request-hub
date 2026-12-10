import { useEffect, useState } from 'react';
import { format, formatDistanceToNowStrict, isPast } from 'date-fns';
import type { RequestWithEmployee } from '@/types';
import { TASK_TYPE_LABELS } from '@/types';
import { RequestMascot } from './RequestMascot';

type Briefing = { message: string; mood: 'idle' | 'working' | 'celebrate' };

function getBriefing(request: RequestWithEmployee): Briefing {
  const firstName = request.employee.full_name.trim().split(/\s+/)[0] || 'a requester';
  const taskType = TASK_TYPE_LABELS[request.task_type]?.toLowerCase() ?? 'request';
  const deadline = new Date(request.target_completion_date);
  const isOpen = request.status === 'pending' || request.status === 'in_progress';

  if (isOpen && isPast(deadline)) {
    return {
      message: `Heads up! This ${taskType} was due ${format(deadline, 'MMM d')} (${formatDistanceToNowStrict(deadline)} ago).`,
      mood: 'working',
    };
  }

  switch (request.status) {
    case 'pending':
      return { message: `New ${taskType} from ${firstName}! Ready to get started?`, mood: 'working' };
    case 'in_progress':
      return {
        message: `We're on it! ${firstName}'s ${taskType} is due in ${formatDistanceToNowStrict(deadline)}.`,
        mood: 'working',
      };
    case 'completed':
      return { message: `Done and delivered! ${firstName} has the output.`, mood: 'celebrate' };
    case 'cancelled':
      return { message: 'This request was cancelled. Nothing to do here.', mood: 'idle' };
    default:
      return { message: `Here's ${firstName}'s request.`, mood: 'idle' };
  }
}

// Reqi slides into the Task Details window and briefs the admin on the request.
// A completed request gets a short celebration before Reqi settles down.
export function ReqiTaskBriefing({ request }: { request: RequestWithEmployee }) {
  const briefing = getBriefing(request);
  const [celebrating, setCelebrating] = useState(briefing.mood === 'celebrate');

  useEffect(() => {
    if (briefing.mood !== 'celebrate') return;
    setCelebrating(true);
    const timer = window.setTimeout(() => setCelebrating(false), 2400);
    return () => window.clearTimeout(timer);
  }, [request.id, briefing.mood]);

  const mood = briefing.mood === 'celebrate' ? (celebrating ? 'celebrate' : 'idle') : briefing.mood;

  return (
    <div className="reqi-slide-in flex items-center overflow-hidden rounded-xl border border-primary/20 bg-primary/5 px-3 py-2">
      <RequestMascot svgClassName="w-16 sm:w-20" bubbleSide="right" mood={mood} message={briefing.message} />
    </div>
  );
}
