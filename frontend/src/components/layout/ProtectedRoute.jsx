import React from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";

const ProtectedRoute = ({ children }) => {
  const { state: { currentUser, loading } } = useAuth();

  if (loading) {
    return (
      <div className="min-h-svh flex items-center justify-center">
        {/* css spin: runs off the main thread while auth + the app chunk load,
            and doesn't wait on framer's lazily-loaded features */}
        <Spinner className="size-8 text-primary" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/signin" replace />;
  }

  return children;
};

export default ProtectedRoute;
