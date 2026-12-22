import { Routes, Route, Navigate, Link } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import HumanCheck from './components/HumanCheck.jsx';
import Home from './pages/Home.jsx';
import BookPage from './pages/BookPage.jsx';
import Favorites from './pages/Favorites.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Admin from './pages/Admin.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import { useAuth } from './AuthContext.jsx';

function Protected({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted page">Loading…</p>;
  if (!user) return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

const Page = ({ children }) => <div className="container page">{children}</div>;

export default function App() {
  return (
    <>
      <Navbar />
      <HumanCheck />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/books/:id" element={<BookPage />} />
          <Route path="/my-library" element={<Protected role="user"><Page><Favorites /></Page></Protected>} />
          <Route path="/login" element={<AuthPage mode="login" role="user" />} />
          <Route path="/signup" element={<AuthPage mode="signup" role="user" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/admin/login" element={<AuthPage mode="login" role="admin" />} />
          <Route path="/admin/signup" element={<AuthPage mode="signup" role="admin" />} />
          <Route path="/admin" element={<Protected role="admin"><Page><Admin /></Page></Protected>} />
          <Route
            path="*"
            element={
              <Page>
                <h1>Page not found</h1>
                <p className="muted">That page doesn't exist. <Link to="/">Go to the library</Link>.</p>
              </Page>
            }
          />
        </Routes>
      </main>
      <footer className="footer">
  <div className="container">
    OmniShelf - The Library. Read freely, one shelf at a time.
    <div className="footer-credit">
      Built by <a href="https://github.com/Pir-Hilal-Ahmad" target="_blank" rel="noopener noreferrer">Pir Hilal Ahmad</a>
    </div>
  </div>
</footer>
    </>
  );
}
