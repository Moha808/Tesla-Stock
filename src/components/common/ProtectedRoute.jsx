import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, requiredRole = null }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#111111] border-t-[#E82127] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-neutral-600">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath = requiredRole === 'admin' ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (user.accountStatus === 'suspended') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5] p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-[#111111]">Account Suspended</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Your account access has been suspended by a platform compliance administrator. Please contact support for review.
          </p>
        </div>
      </div>
    );
  }

  if (requiredRole === 'admin' && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
