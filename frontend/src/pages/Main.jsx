import React, { useContext } from 'react'
import { AuthContext } from '../features/auth/AuthContext'
import { Navigate } from 'react-router-dom';

const Main = () => {
  const { accessToken} = useContext(AuthContext);

  return accessToken ? (
    <Navigate to="/dashboard" replace />
  ) : (
    <Navigate to="/login" replace />
  );
};

export default Main;