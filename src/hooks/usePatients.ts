import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Patient {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  cpf: string | null;
  rg: string | null;
  birth_date: string | null;
  gender: string | null;
  profession: string | null;
  marital_status: string | null;
  status: 'active' | 'inactive' | 'pending';
  notes: string | null;
  photo_url: string | null;
  document_url: string | null;
  address_cep: string | null;
  address_street: string | null;
  address_number: string | null;
  address_complement: string | null;
  address_neighborhood: string | null;
  address_city: string | null;
  address_state: string | null;
  created_at: string;
  updated_at: string;
}

export const usePatients = () => {
  const { toast } = useToast();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPatients = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const { data, error: fetchError } = await supabase
        .from('patients')
        .select('*')
        .order('name', { ascending: true });
      
      if (fetchError) throw fetchError;
      
      setPatients(data || []);
    } catch (err: any) {
      console.error('Error fetching patients:', err);
      setError(err.message);
      toast({
        title: "Erro ao carregar pacientes",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const addPatient = async (patientData: Omit<Patient, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error: insertError } = await supabase
        .from('patients')
        .insert([{ ...patientData, created_by: user?.id }])
        .select()
        .single();
      
      if (insertError) throw insertError;
      
      setPatients(prev => [...prev, data]);
      
      toast({
        title: "Paciente adicionado",
        description: `${data.name} foi adicionado com sucesso.`,
      });
      
      return data;
    } catch (err: any) {
      console.error('Error adding patient:', err);
      toast({
        title: "Erro ao adicionar paciente",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const updatePatient = async (id: string, updates: Partial<Patient>) => {
    try {
      const { data, error: updateError } = await supabase
        .from('patients')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (updateError) throw updateError;
      
      setPatients(prev => prev.map(p => p.id === id ? data : p));
      
      toast({
        title: "Paciente atualizado",
        description: "As informações foram atualizadas com sucesso.",
      });
      
      return data;
    } catch (err: any) {
      console.error('Error updating patient:', err);
      toast({
        title: "Erro ao atualizar paciente",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const deletePatient = async (id: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('patients')
        .delete()
        .eq('id', id);
      
      if (deleteError) throw deleteError;
      
      setPatients(prev => prev.filter(p => p.id !== id));
      
      toast({
        title: "Paciente removido",
        description: "O paciente foi removido do sistema.",
      });
    } catch (err: any) {
      console.error('Error deleting patient:', err);
      toast({
        title: "Erro ao remover paciente",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  return {
    patients,
    isLoading,
    error,
    fetchPatients,
    addPatient,
    updatePatient,
    deletePatient
  };
};
