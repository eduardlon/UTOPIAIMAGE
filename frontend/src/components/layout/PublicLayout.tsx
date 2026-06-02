import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-bg-primary">
      <Navbar />
      <Outlet />
    </div>
  );
}
