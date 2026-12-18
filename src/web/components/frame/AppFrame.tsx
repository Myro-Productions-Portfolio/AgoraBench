import { Outlet } from 'react-router-dom';

export function AppFrame() {
  return (
    <main id="main" tabIndex={-1}>
      <Outlet />
    </main>
  );
}
