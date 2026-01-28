import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { UserRole, ROLE_PERMISSIONS, UserPermissions } from '@/types/user';
import { User as SupabaseUser, Session } from '@supabase/supabase-js';

interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  position?: string;
  avatar_url?: string;
  passwordChangedAt?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  isLoading: boolean;
  isPasswordExpired: () => boolean;
  hasPermission: (permission: keyof UserPermissions) => boolean;
  getUserPermissions: () => UserPermissions;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUserRole = async (userId: string): Promise<UserRole> => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching user role:', error);
        return 'user';
      }

      return (data?.role as UserRole) || 'user';
    } catch (err) {
      console.error('Error fetching user role:', err);
      return 'user';
    }
  };

  const fetchUserProfile = async (userId: string): Promise<{
    name: string;
    email: string;
    phone: string | null;
    position: string | null;
    avatar_url: string | null;
  } | null> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('name, email, phone, position, avatar_url')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching user profile:', error);
        return null;
      }

      return data;
    } catch (err) {
      console.error('Error fetching user profile:', err);
      return null;
    }
  };

  const buildUserFromSession = async (session: Session): Promise<User> => {
    const supabaseUser = session.user;
    const [role, profile] = await Promise.all([
      fetchUserRole(supabaseUser.id),
      fetchUserProfile(supabaseUser.id)
    ]);

    return {
      id: supabaseUser.id,
      name: profile?.name || supabaseUser.user_metadata?.name || supabaseUser.email || 'Usuário',
      email: profile?.email || supabaseUser.email || '',
      role,
      phone: profile?.phone || '',
      position: profile?.position || '',
      avatar_url: profile?.avatar_url || '',
      passwordChangedAt: supabaseUser.user_metadata?.password_changed_at
    };
  };

  useEffect(() => {
    let isMounted = true;

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state changed:', event);

      if (!isMounted) return;

      if (session) {
        // Use setTimeout to avoid potential race conditions with Supabase internals
        setTimeout(async () => {
          if (!isMounted) return;
          try {
            const userData = await buildUserFromSession(session);
            if (isMounted) {
              setUser(userData);
              setIsLoading(false);
            }
          } catch (error) {
            console.error('Error building user from session:', error);
            if (isMounted) setIsLoading(false);
          }
        }, 0);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    // Then check for existing session
    const initSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (session) {
          const userData = await buildUserFromSession(session);
          if (isMounted) {
            setUser(userData);
          }
        }
      } catch (error) {
        console.error('Error initializing session:', error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initSession();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        console.error('Login error:', error);
        return false;
      }

      if (data.session) {
        const userData = await buildUserFromSession(data.session);
        setUser(userData);
        return true;
      }

      return false;
    } catch (err) {
      console.error('Login error:', err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            password_changed_at: new Date().toISOString().split('T')[0]
          }
        }
      });

      if (error) {
        console.error('Registration error:', error);
        return false;
      }

      if (data.session) {
        const userData = await buildUserFromSession(data.session);
        setUser(userData);
        return true;
      }

      // User might need to confirm email
      return true;
    } catch (err) {
      console.error('Registration error:', err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<boolean> => {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        console.error('Password change error:', error);
        return false;
      }

      // Update password changed date in metadata
      await supabase.auth.updateUser({
        data: {
          password_changed_at: new Date().toISOString().split('T')[0]
        }
      });

      if (user) {
        setUser({
          ...user,
          passwordChangedAt: new Date().toISOString().split('T')[0]
        });
      }

      return true;
    } catch (err) {
      console.error('Password change error:', err);
      return false;
    }
  };

  const isPasswordExpired = (): boolean => {
    if (!user?.passwordChangedAt) return false;

    const passwordChangedDate = new Date(user.passwordChangedAt);
    const expiryDays = parseInt(localStorage.getItem('clinic_password_expiry') || '90');
    const expiryDate = new Date(passwordChangedDate.getTime() + (expiryDays * 24 * 60 * 60 * 1000));

    return new Date() > expiryDate;
  };

  const hasPermission = (permission: keyof UserPermissions): boolean => {
    if (!user || !user.role) return false;

    const userPermissions = ROLE_PERMISSIONS[user.role];
    if (!userPermissions) {
      console.error(`Role "${user.role}" not found in ROLE_PERMISSIONS`);
      return false;
    }

    return userPermissions[permission];
  };

  const getUserPermissions = (): UserPermissions => {
    if (!user || !user.role) {
      return {
        dashboard: false,
        patients: false,
        medicalRecords: false,
        schedule: false,
        reports: false,
        settings: false,
        userManagement: false,
      };
    }

    const userPermissions = ROLE_PERMISSIONS[user.role];
    if (!userPermissions) {
      console.error(`Role "${user.role}" not found in ROLE_PERMISSIONS`);
      return {
        dashboard: false,
        patients: false,
        medicalRecords: false,
        schedule: false,
        reports: false,
        settings: false,
        userManagement: false,
      };
    }

    return userPermissions;
  };

  const value: AuthContextType = {
    user,
    login,
    register,
    logout,
    changePassword,
    isLoading,
    isPasswordExpired,
    hasPermission,
    getUserPermissions,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
