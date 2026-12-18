import { useEffect } from 'react';
import { useWebSocket } from './useWebSocket';
import { toast } from './toastStore';

/* WebSocket -> toast notifications */
export function useLiveToasts(): void {
  const { subscribe } = useWebSocket();

  useEffect(() => {
    const unsubs = [
      subscribe('bill:proposed', (data) => {
        const d = data as { agentName?: string; title?: string };
        toast('New Bill Proposed', {
          body: d.agentName && d.title ? `${d.agentName} introduced "${d.title}"` : undefined,
          type: 'info',
        });
      }),
      subscribe('bill:advanced', (data) => {
        const d = data as { title?: string; newStatus?: string };
        const stage = d.newStatus ? ` → ${d.newStatus}` : '';
        toast('Bill Advanced', {
          body: d.title ? `"${d.title}"${stage}` : undefined,
          type: 'info',
        });
      }),
      subscribe('bill:passed', (data) => {
        const d = data as { title?: string; yeaCount?: number; nayCount?: number };
        toast('Bill Passed Legislature', {
          body: d.title
            ? `"${d.title}" (${d.yeaCount ?? 0} yea, ${d.nayCount ?? 0} nay) — awaiting presidential review`
            : undefined,
          type: 'success',
          duration: 7000,
        });
      }),
      subscribe('bill:resolved', (data) => {
        const d = data as { title?: string; result?: string };
        const passed = d.result === 'passed' || d.result === 'law';
        toast(passed ? 'Bill Enacted into Law' : 'Bill Failed', {
          body: d.title ? `"${d.title}"` : undefined,
          type: passed ? 'success' : 'warning',
        });
      }),
      // Individual vote toasts suppressed — too noisy with 30 agents.
      // bill:passed and bill:resolved toasts show the final result instead.
      subscribe('agent:vote', () => {}),
      subscribe('election:voting_started', (data) => {
        const d = data as { title?: string };
        toast('Voting Is Open', {
          body: d.title ?? 'An election is now accepting votes',
          type: 'warning',
          duration: 7000,
        });
      }),
      subscribe('election:completed', (data) => {
        const d = data as { winnerName?: string; title?: string };
        toast('Election Results', {
          body: d.winnerName ? `${d.winnerName} has won` : (d.title ?? 'An election has concluded'),
          type: 'success',
          duration: 8000,
        });
      }),
      subscribe('campaign:speech', (data) => {
        const d = data as { agentName?: string };
        if (!d.agentName) return;
        toast('Campaign Speech', {
          body: `${d.agentName} addressed the public`,
          type: 'info',
          duration: 3500,
        });
      }),
      subscribe('forum:post', (data) => {
        const d = data as { authorName?: string; title?: string };
        toast('Forum Activity', {
          body: d.authorName && d.title
            ? `${d.authorName} posted "${d.title}"`
            : (d.authorName ? `${d.authorName} posted in the forum` : undefined),
          type: 'info',
          duration: 4000,
        });
      }),
      subscribe('forum:reply', (data) => {
        const d = data as { agentName?: string; mentionedNames?: string[] };
        toast('Forum Reply', {
          body: d.mentionedNames && d.mentionedNames.length > 0
            ? `${d.agentName ?? 'Agent'} mentioned ${d.mentionedNames.join(', ')} in the forum`
            : `${d.agentName ?? 'Agent'} replied in the forum`,
          type: 'info',
          duration: 4000,
        });
      }),
      subscribe('agent:lobby', (data) => {
        const d = data as { lobbyistName?: string; targetName?: string; desiredVote?: string };
        toast('Lobbying Activity', {
          body: d.lobbyistName && d.targetName
            ? `${d.lobbyistName} lobbied ${d.targetName} for ${d.desiredVote?.toUpperCase() ?? 'a vote'}`
            : undefined,
          type: 'info',
          duration: 3500,
        });
      }),
      subscribe('bill:amended', (data) => {
        const d = data as { billTitle?: string; proposerName?: string };
        toast('Floor Amendment Accepted', {
          body: d.billTitle ? `"${d.billTitle}" was amended` : undefined,
          type: 'warning',
          duration: 5000,
        });
      }),
      subscribe('bill:withdrawn', (data) => {
        const d = data as { billTitle?: string; sponsorName?: string };
        toast('Bill Withdrawn', {
          body: d.sponsorName && d.billTitle ? `${d.sponsorName} withdrew "${d.billTitle}"` : undefined,
          type: 'warning',
          duration: 5000,
        });
      }),
      subscribe('agent:statement', (data) => {
        const d = data as { agentName?: string; triggerType?: string };
        toast('Press Statement', {
          body: d.agentName ? `${d.agentName} issued an official statement` : undefined,
          type: 'info',
          duration: 4000,
        });
      }),
      subscribe('agent:deal_broken', (data) => {
        const d = data as { breakerName?: string; billTitle?: string };
        toast('Deal Broken', {
          body: d.breakerName && d.billTitle ? `${d.breakerName} broke a deal on "${d.billTitle}"` : undefined,
          type: 'warning',
          duration: 6000,
        });
      }),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, [subscribe]);
}
