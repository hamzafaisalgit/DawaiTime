import { NavLink, Outlet } from 'react-router-dom';

import { useAuth } from '../../auth/context';
import { supabase } from '../../lib/supabase';
import { countByStatus, usePharmacyList } from './usePharmacies';

export default function AdminLayout() {
  const auth = useAuth();
  const state = usePharmacyList();
  const pending = countByStatus(state.pharmacies).pending;

  return (
    <div className="admin">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small" aria-hidden="true">
            D
          </div>
          <div>
            <strong>DawaiTime</strong>
            <span>Admin</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/admin" end>
            Overview
          </NavLink>
          <NavLink to="/admin/approvals">
            Pharmacy approvals
            {pending > 0 ? <span className="count">{pending}</span> : null}
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <span className="sidebar-user">{auth.status === 'signed-in' ? auth.name : ''}</span>
          <button className="btn ghost-dark" type="button" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet context={state} />
      </main>
    </div>
  );
}
