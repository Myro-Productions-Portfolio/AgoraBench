import '@testing-library/jest-dom';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { useUrlState } from '@/lib/url-state';

function Probe() {
  const [state, update] = useUrlState();
  const loc = useLocation();
  const type = useNavigationType();
  return (
    <div>
      <output data-testid="search">{loc.search}</output>
      <output data-testid="type">{type}</output>
      <output data-testid="page">{state.page}</output>
      <button onClick={() => update({ status: 'in' })}>push</button>
      <button onClick={() => update({ q: 'tax' }, { replace: true })}>replace</button>
      <button onClick={() => update({ page: '3' })}>page</button>
    </div>
  );
}

function setup(at = '/laws?page=4') {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <Probe />
    </MemoryRouter>,
  );
}

describe('useUrlState', () => {
  it('pushes a history entry by default and resets page', () => {
    setup();
    fireEvent.click(screen.getByText('push'));
    expect(screen.getByTestId('type')).toHaveTextContent('PUSH');
    expect(screen.getByTestId('search')).toHaveTextContent('?status=in');
  });

  it('replaces the entry when asked', () => {
    setup();
    fireEvent.click(screen.getByText('replace'));
    expect(screen.getByTestId('type')).toHaveTextContent('REPLACE');
    expect(screen.getByTestId('search')).toHaveTextContent('?q=tax');
  });

  it('keeps an explicit page in the patch', () => {
    setup('/laws?status=in');
    fireEvent.click(screen.getByText('page'));
    expect(screen.getByTestId('type')).toHaveTextContent('PUSH');
    expect(screen.getByTestId('page')).toHaveTextContent('3');
    expect(screen.getByTestId('search')).toHaveTextContent('status=in');
  });
});
