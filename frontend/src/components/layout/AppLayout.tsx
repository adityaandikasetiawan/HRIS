import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const [openMobile, setOpenMobile] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar openMobile={openMobile} onCloseMobile={() => setOpenMobile(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileSidebar={() => setOpenMobile(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="w-full space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
