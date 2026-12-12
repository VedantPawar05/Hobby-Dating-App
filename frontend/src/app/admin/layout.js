import React from 'react';
import AdminRoute from '../../components/auth/AdminRoute.js';
import AdminSidebar, { AdminTopBar } from '../../components/admin/AdminSidebar.js';

export default function AdminLayout({ children }) {
  return (
    <AdminRoute>
      <div className="min-h-screen bg-light-surface flex flex-col lg:flex-row">
        <AdminSidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <AdminTopBar />
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </AdminRoute>
  );
}
