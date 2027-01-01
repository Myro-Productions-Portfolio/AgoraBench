import '@testing-library/jest-dom';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AgentName } from '@/components/display/AgentName';
import { StatusBadge } from '@/components/display/StatusBadge';
import { KpiCard } from '@/components/display/KpiCard';
import { lawStatus, reviewBadge } from '@/lib/status';

describe('display components', () => {
  it('AgentName shows initials, name and party word', () => {
    render(<AgentName name="Anika Sorensen" alignment="technocrat" />);
    expect(screen.getByText('AS')).toBeInTheDocument();
    expect(screen.getByText('Anika Sorensen')).toBeInTheDocument();
    expect(screen.getByText(/Technocrat/)).toBeInTheDocument();
  });

  it('AgentName falls back to a dash without a name and omits the party for unknown alignment', () => {
    const { rerender } = render(<AgentName name={null} alignment={null} />);
    expect(screen.getByText('–')).toBeInTheDocument();
    rerender(<AgentName name="Matisse" alignment="mystery" />);
    expect(screen.getByText('Matisse')).toBeInTheDocument();
    expect(screen.queryByText(/·/)).not.toBeInTheDocument();
  });

  it('StatusBadge pairs a dot with text', () => {
    const { container } = render(<StatusBadge tone="up">In force</StatusBadge>);
    expect(screen.getByText('In force')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('KpiCard renders value and label', () => {
    render(<KpiCard label="In force" value="3,804" />);
    expect(screen.getByText('3,804')).toBeInTheDocument();
    expect(screen.getByText('In force')).toBeInTheDocument();
  });

  it('maps law and review status', () => {
    expect(lawStatus({ isActive: true, reviewStatus: null }).label).toBe('In force');
    expect(lawStatus({ isActive: false, reviewStatus: 'struck_down' }).label).toBe('Void');
    expect(lawStatus({ isActive: false, reviewStatus: null }).label).toBe('Expired');
    expect(reviewBadge(null)).toBeNull();
    expect(reviewBadge('pending')).toEqual({ label: 'Pending review', tone: 'soon' });
  });
});
