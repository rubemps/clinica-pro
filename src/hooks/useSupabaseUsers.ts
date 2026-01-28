import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface SupabaseUser {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string | null;
  position: string | null;
  avatar_url: string | null;
  work_days: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  role?: string;
}

export const useSupabaseUsers = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<SupabaseUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch profiles with their roles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('name', { ascending: true });

      if (profilesError) throw profilesError;

      // Fetch roles for all users
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('*');

      if (rolesError) {
        console.warn('Could not fetch roles:', rolesError);
      }

      // Combine profiles with roles
      const usersWithRoles = (profiles || []).map(profile => {
        const userRole = roles?.find(r => r.user_id === profile.user_id);
        return {
          ...profile,
          role: userRole?.role || 'user'
        };
      });

      setUsers(usersWithRoles);
    } catch (err: any) {
      console.error('Error fetching users:', err);
      setError(err.message);
      toast({
        title: "Erro ao carregar atendentes",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchUsers();

    // Subscribe to realtime changes on profiles table
    const profilesChannel = supabase
      .channel('profiles-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles'
        },
        () => {
          fetchUsers();
        }
      )
      .subscribe();

    // Subscribe to realtime changes on user_roles table
    const rolesChannel = supabase
      .channel('user-roles-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_roles'
        },
        () => {
          fetchUsers();
        }
      )
      .subscribe();

    // Cleanup subscriptions on unmount
    return () => {
      supabase.removeChannel(profilesChannel);
      supabase.removeChannel(rolesChannel);
    };
  }, [fetchUsers]);

  const updateUser = async (userId: string, updates: Partial<SupabaseUser>) => {
    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          name: updates.name,
          email: updates.email,
          phone: updates.phone,
          position: updates.position,
          avatar_url: updates.avatar_url,
          work_days: updates.work_days,
          is_active: updates.is_active,
        })
        .eq('id', userId);

      if (updateError) throw updateError;

      // Refresh to get the updated data from the server
      await fetchUsers();

      toast({
        title: "Atendente atualizado",
        description: "As informações foram atualizadas com sucesso.",
      });

      return true;
    } catch (err: any) {
      console.error('Error updating user:', err);
      toast({
        title: "Erro ao atualizar atendente",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const toggleUserStatus = async (userId: string) => {
    try {
      const user = users.find(u => u.id === userId);
      if (!user) return;

      const newStatus = !user.is_active;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ is_active: newStatus })
        .eq('id', userId);

      if (updateError) throw updateError;

      // Update local state without refetching
      setUsers(prev => prev.map(u =>
        u.id === userId ? { ...u, is_active: newStatus } : u
      ));

      toast({
        title: newStatus ? "Atendente ativado" : "Atendente desativado",
        description: `${user.name} foi ${newStatus ? 'ativado' : 'desativado'} com sucesso.`,
      });
    } catch (err: any) {
      console.error('Error toggling user status:', err);
      toast({
        title: "Erro ao alterar status",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (deleteError) throw deleteError;

      setUsers(prev => prev.filter(u => u.id !== userId));

      toast({
        title: "Atendente removido",
        description: "O atendente foi removido do sistema.",
      });
    } catch (err: any) {
      console.error('Error deleting user:', err);
      toast({
        title: "Erro ao remover atendente",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const updateUserRole = async (userId: string, newRole: string) => {
    try {
      const user = users.find(u => u.id === userId);
      if (!user) return;

      // Update the role in user_roles table
      const { error: updateError } = await supabase
        .from('user_roles')
        .update({ role: newRole as any })
        .eq('user_id', user.user_id);

      if (updateError) throw updateError;

      // Update local state without refetching
      setUsers(prev => prev.map(u =>
        u.id === userId ? { ...u, role: newRole } : u
      ));

      toast({
        title: "Cargo atualizado",
        description: "O cargo do atendente foi atualizado com sucesso.",
      });
    } catch (err: any) {
      console.error('Error updating user role:', err);
      toast({
        title: "Erro ao atualizar cargo",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const isEmailRegistered = useCallback((email: string): boolean => {
    const normalizedEmail = email.trim().toLowerCase();
    return users.some(user => user.email.toLowerCase() === normalizedEmail);
  }, [users]);

  const createUser = async (userData: {
    name: string;
    email: string;
    phone?: string;
    position?: string;
    work_days?: string[];
    avatar_url?: string;
    role?: string;
  }) => {
    try {
      // Check if email already exists in the local list
      if (isEmailRegistered(userData.email)) {
        throw new Error('Este e-mail já está cadastrado no sistema');
      }

      // Call edge function to create user with admin API
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          name: userData.name,
          email: userData.email,
          phone: userData.phone || null,
          position: userData.position || null,
          work_days: userData.work_days || [],
          avatar_url: userData.avatar_url || null,
          role: userData.role || 'user'
        }
      });

      // Handle edge function errors
      if (error) {
        console.error('Invoke error:', error);

        let errorMessage = 'Erro ao criar atendente. Verifique as permissões.';

        // Handle FunctionsHttpError and extract body
        if (error.context) {
          try {
            const response = error.context;
            if (response.body) {
              // If body is a Blob, we need to read it
              const text = typeof response.body.text === 'function'
                ? await response.body.text()
                : (typeof response.body === 'string' ? response.body : null);

              if (text) {
                const errorBody = JSON.parse(text);
                errorMessage = errorBody.error || errorBody.message || errorMessage;
              }
            }
          } catch (e) {
            console.error('Failed to parse error body:', e);
          }
        } else if (error.message) {
          errorMessage = error.message;
        }

        // Special case for Function not found
        if (errorMessage.includes('Function not found')) {
          errorMessage = 'Função "create-user" não encontrada. Verifique se ela foi implantada.';
        }

        // Translate common Supabase auth errors
        if (errorMessage.toLowerCase().includes('email address has already been registered') ||
          errorMessage.toLowerCase().includes('user already exists')) {
          errorMessage = 'Este e-mail já está cadastrado no sistema.';
        }

        throw new Error(errorMessage);
      }

      if (data?.error) {
        let errorMessage = data.error;
        if (errorMessage.toLowerCase().includes('email address has already been registered')) {
          errorMessage = 'Este e-mail já está cadastrado no sistema.';
        }
        throw new Error(errorMessage);
      }

      // Refresh the users list
      await fetchUsers();

      toast({
        title: "Atendente criado",
        description: data?.message || `${userData.name} foi adicionado com sucesso.`,
      });

      return data?.profile;
    } catch (err: any) {
      console.error('Error creating user:', err);
      toast({
        title: "Erro ao criar atendente",
        description: err.message || 'Erro desconhecido ao criar atendente',
        variant: "destructive"
      });
      throw err;
    }
  };

  return {
    users,
    isLoading,
    error,
    fetchUsers,
    createUser,
    updateUser,
    toggleUserStatus,
    deleteUser,
    updateUserRole,
    isEmailRegistered
  };
};
