import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Profile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string | null;
  position: string | null;
  avatar_url: string | null;
  work_days: string[] | null;
  is_active: boolean;
  role?: string;
  created_at: string;
  updated_at: string;
}

export const useProfiles = () => {
  const { toast } = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfiles = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('name', { ascending: true });

      if (profilesError) throw profilesError;

      // Fetch roles for all users
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) {
        console.warn('Could not fetch roles in useProfiles:', rolesError);
      }

      const combinedData = (profilesData || []).map(profile => ({
        ...profile,
        role: roles?.find(r => r.user_id === profile.user_id)?.role || 'user'
      }));

      setProfiles(combinedData);
    } catch (err: any) {
      console.error('Error fetching profiles:', err);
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
    fetchProfiles();
  }, [fetchProfiles]);

  const updateProfile = async (id: string, updates: Partial<Profile>) => {
    try {
      const { data, error: updateError } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (updateError) throw updateError;

      setProfiles(prev => prev.map(p => p.id === id ? data : p));

      toast({
        title: "Perfil atualizado",
        description: "As informações foram atualizadas com sucesso.",
      });

      return data;
    } catch (err: any) {
      console.error('Error updating profile:', err);
      toast({
        title: "Erro ao atualizar perfil",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  return {
    profiles,
    isLoading,
    error,
    fetchProfiles,
    updateProfile
  };
};
