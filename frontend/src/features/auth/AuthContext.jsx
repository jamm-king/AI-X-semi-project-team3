import axios from "axios";
import { createContext, useEffect, useRef, useState } from "react";
import { api, API_BASE_URL } from "../../api/axios";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const[accessToken, setAccessToken] = useState(null);
  const[userId, setUserId] = useState(null);
  const[loading, setLoading] = useState(true);

  const tokenRef = useRef(null);
  const refershPromiseRef = useRef(null);

  const saveToken = (token) => {
    tokenRef.current = token;
    setAccessToken(token);
  };

  const clearAuth = () => {
    saveToken(null);
    setUserId(null);
  }
  
  const refreshAccessToken = async () => {
    if (!refershPromiseRef.current) {
      refershPromiseRef.current = axios.post(
        url=API_BASE_URL + "/refresh",
        data={},
        config={ withCredentials: true }
      ).then(({ data }) => {
        saveToken(data.accessToken);
        setUserId(data.userId);
        return data.accessToken;
      }).finally(() => {
        refershPromiseRef.current = null;
      });
    }
    return refershPromiseRef.current;
  }

  const login = async (email, password) => {
    const { token } = await api.post("/login", {
      email,
      password
    });

    saveToken(token.accessToken);
    setUserId(token.userId);
  }

  const logout = async() => {
    try {
      await api.post("/logout");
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