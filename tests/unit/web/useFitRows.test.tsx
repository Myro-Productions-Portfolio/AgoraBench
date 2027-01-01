import '@testing-library/jest-dom';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { useFitRows } from '@/components/data/useFitRows';

const observers: { cb: () => void; els: Element[]; disconnected: boolean }[] = [];

class FakeRO {
  rec = { cb: () => {}, els: [] as Element[], disconnected: false };
  constructor(cb: () => void) {
    this.rec.cb = cb;
    observers.push(this.rec);
  }
  observe(el: Element) {
    this.rec.els.push(el);
  }
  disconnect() {
    this.rec.disconnected = true;
  }
  unobserve() {}
}

function Probe() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(true);
  const rows = useFitRows(el, 50, 3, 20);
  return (
    <div>
      <output data-testid="rows">{rows}</output>
      <button onClick={() => setShown((s) => !s)}>toggle</button>
      {shown && (
        <div
          ref={(n) => {
            if (n) Object.defineProperty(n, 'clientHeight', { configurable: true, value: 520 });
            setEl(n);
          }}
        />
      )}
    </div>
  );
}

describe('useFitRows', () => {
  afterEach(() => {
    observers.length = 0;
    vi.unstubAllGlobals();
  });

  it('re-observes after the wrapper remounts and ignores a disconnected node', () => {
    vi.stubGlobal('ResizeObserver', FakeRO);
    render(<Probe />);
    expect(screen.getByTestId('rows')).toHaveTextContent('10');
    const first = observers[0]!;
    expect(first.els).toHaveLength(1);

    fireEvent.click(screen.getByText('toggle'));
    expect(first.disconnected).toBe(true);
    const detached = first.els[0]!;
    Object.defineProperty(detached, 'clientHeight', { configurable: true, value: 0 });
    act(() => first.cb());
    expect(screen.getByTestId('rows')).toHaveTextContent('10');

    fireEvent.click(screen.getByText('toggle'));
    const second = observers.at(-1)!;
    expect(second).not.toBe(first);
    expect(second.els).toHaveLength(1);
    expect(second.els[0]).not.toBe(detached);
    expect(screen.getByTestId('rows')).toHaveTextContent('10');
  });
});
