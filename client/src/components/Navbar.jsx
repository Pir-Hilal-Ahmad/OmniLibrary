import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect x="3" y="5" width="5" height="16" rx="1" fill="#F0A202" />
      <rect x="10" y="3" width="5" height="18" rx="1" fill="#4FB3C4" />
      <rect x="17" y="7" width="5" height="14" rx="1" fill="#F3F5F7" transform="rotate(8 19 14)" />
    </svg>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          <Mark />
          <span>OmniShelf<span className="brand-sub"> - The Library</span></span>
        </Link>
        <nav>
          {!user && (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/signup" className="btn small accent">Sign up</Link>
              <NavLink to="/admin/login" className="nav-quiet">Admin</NavLink>
            </>
          )}
          {user?.role === 'user' && <NavLink to="/my-library">My Library</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin">Dashboard</NavLink>}
          {user && (
            <>
              <span className="nav-quiet">{user.name.split(' ')[0]}</span>
              <button
                className="btn small outline"
                onClick={() => {
                  logout();
                  nav('/');
                }}
              >
                Log out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
