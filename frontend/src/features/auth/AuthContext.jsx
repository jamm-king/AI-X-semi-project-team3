import { createContext, useEffect, useRef, useState } from "react";
import { api, auth } from "../../api/axios";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const[accessToken, setAccessToken] = useState(null);
  const[userId, setUserId] = useState(null);
  const[loading, setLoading] = useState(true);

  const tokenRef = useRef(null);
  const refreshPromiseRef = useRef(null);

  const saveToken = (token) => {
    tokenRef.current = token;
    setAccessToken(token);
  };

  const clearAuth = () => {
    saveToken(null);
    setUserId(null);
  }
  
  const refreshAccessToken = async () => {
    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = auth.post("/refresh").then(({ data }) => {
        saveToken(data.accessToken);
        setUserId(data.userId);
        return data.accessToken;
      }).finally(() => {
        refreshPromiseRef.current = null;
      });
    }
    return refreshPromiseRef.current;
  }

  const login = async (email, password) => {
    const { data } = await auth.post("/login", {
      email,
      password
    });

    saveToken(data.accessToken);
    setUserId(data.userId);
  }

  const logout = async() => {
    try {
      await auth.post("/logout");
    } finally {
      clearAuth();
    }
  };

  useEffect(() => {
    const reqId = api.interceptors.request.use(
      (config) => {
        if(tokenRef.current) {
          config.headers.Authorization = `Bearer ${tokenRef.current}`;
        }
        return config;
      }
    );
    
    const resId = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        if(error.response?.status !== 401 || !originalRequest || originalRequest._retry
           || originalRequest.url === "/login" || originalRequest.url === "/logout") {
          return Promise.reject(error);
        }

        originalRequest._retry = true;
        try {
          const newToken = await refreshAccessToken();
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        } catch(refreshError) {
          clearAuth();
          return Promise.reject(refreshError);
        }
      }
    )

    return () => {
      api.interceptors.request.eject(reqId);
      api.interceptors.response.eject(resId);
    }
  }, []);

  useEffect(() => {
    let active = true;
    refreshAccessToken().catch(() => {
      if(active) clearAuth();
    }).finally(() => {
      if(active) setLoading(false);
    })
    return () => {
      active = false;
    }
  }, [])

  return (
    <AuthContext.Provider value={{
      accessToken,
      userId,
      loading,
      login,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  )
}
