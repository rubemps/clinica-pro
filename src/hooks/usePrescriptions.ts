import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Prescription, Medication } from '@/types/prescription';
import { Json } from '@/integrations/supabase/types';

export const usePrescriptions = () => {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchPrescriptions = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('prescriptions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Parse medications from JSONB
      const parsedData = (data || []).map(item => ({
        ...item,
        medications: (item.medications as unknown as Medication[]) || []
      }));

      setPrescriptions(parsedData);
      setError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao carregar receitas';
      setError(errorMessage);
      toast({
        title: "Erro",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPrescriptions();
  }, [fetchPrescriptions]);

  const addPrescription = async (prescriptionData: Omit<Prescription, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('prescriptions')
        .insert([{
          ...prescriptionData,
          medications: prescriptionData.medications as unknown as Json,
          created_by: user?.id
        }])
        .select()
        .single();

      if (error) throw error;

      const newPrescription = {
        ...data,
        medications: (data.medications as unknown as Medication[]) || []
      };

      setPrescriptions(prev => [newPrescription, ...prev]);
      toast({
        title: "Sucesso",
        description: "Receita criada com sucesso!",
      });
      return newPrescription;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao criar receita';
      toast({
        title: "Erro",
        description: errorMessage,
        variant: "destructive",
      });
      throw err;
    }
  };

  const updatePrescription = async (id: string, updates: Partial<Prescription>) => {
    try {
      const updateData = {
        ...updates,
        medications: updates.medications ? (updates.medications as unknown as Json) : undefined
      };

      const { data, error } = await supabase
        .from('prescriptions')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const updatedPrescription = {
        ...data,
        medications: (data.medications as unknown as Medication[]) || []
      };

      setPrescriptions(prev => 
        prev.map(p => p.id === id ? updatedPrescription : p)
      );
      toast({
        title: "Sucesso",
        description: "Receita atualizada com sucesso!",
      });
      return updatedPrescription;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao atualizar receita';
      toast({
        title: "Erro",
        description: errorMessage,
        variant: "destructive",
      });
      throw err;
    }
  };

  const deletePrescription = async (id: string) => {
    try {
      const { error } = await supabase
        .from('prescriptions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setPrescriptions(prev => prev.filter(p => p.id !== id));
      toast({
        title: "Sucesso",
        description: "Receita excluída com sucesso!",
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao excluir receita';
      toast({
        title: "Erro",
        description: errorMessage,
        variant: "destructive",
      });
      throw err;
    }
  };

  return {
    prescriptions,
    isLoading,
    error,
    fetchPrescriptions,
    addPrescription,
    updatePrescription,
    deletePrescription
  };
};
