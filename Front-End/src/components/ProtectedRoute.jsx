import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute — wraps a component and redirects to the appropriate
 * login page if the user is not authenticated or lacks the required role.
 *
 * Usage:
 *   <Route path="/WardenDash" element={
 *     <ProtectedRoute roles={['warden']}>
 *       <WardenDashboard />
 *     </ProtectedRoute>
 *   } />
 */
export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();

  // Still restoring auth state from localStorage
  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '60vh',
        fontSize: '1.2rem',
        color: '#666',
      }}>
        Loading...
      </div>
    );
  }

  // Not logged in — redirect to home
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Logged in but wrong role — redirect to home
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  // Authorized — render the protected component
  return children;
}
