import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Establishment {
  id: string;
  name: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  address_street: string | null;
  address_number: string | null;
  address_neighborhood: string | null;
  address_city: string | null;
  address_state: string | null;
  address_cep: string | null;
  created_at: string;
  updated_at: string;
}

export interface EstablishmentFormData {
  name: string;
  cnpj: string;
  phone: string;
  email: string;
  logo_url: string;
  address_street: string;
  address_number: string;
  address_neighborhood: string;
  address_city: string;
  address_state: string;
  address_cep: string;
}

export const useEstablishmentDB = () => {
  const { toast } = useToast();
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEstablishment = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const { data, error: fetchError } = await supabase
        .from('establishments')
        .select('*')
        .limit(1)
        .maybeSingle();
      
      if (fetchError) throw fetchError;
      
      setEstablishment(data);
    } catch (err: any) {
      console.error('Error fetching establishment:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEstablishment();
  }, [fetchEstablishment]);

  const createEstablishment = async (formData: EstablishmentFormData) => {
    try {
      const { data, error: createError } = await supabase
        .from('establishments')
        .insert({
          name: formData.name,
          cnpj: formData.cnpj || null,
          phone: formData.phone || null,
          email: formData.email || null,
          logo_url: formData.logo_url || null,
          address_street: formData.address_street || null,
          address_number: formData.address_number || null,
          address_neighborhood: formData.address_neighborhood || null,
          address_city: formData.address_city || null,
          address_state: formData.address_state || null,
          address_cep: formData.address_cep || null,
        })
        .select()
        .single();
      
      if (createError) throw createError;
      
      setEstablishment(data);
      
      toast({
        title: "Estabelecimento criado",
        description: "As informações foram salvas com sucesso.",
      });
      
      return data;
    } catch (err: any) {
      console.error('Error creating establishment:', err);
      toast({
        title: "Erro ao criar estabelecimento",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const updateEstablishment = async (id: string, formData: Partial<EstablishmentFormData>) => {
    try {
      const { data, error: updateError } = await supabase
        .from('establishments')
        .update({
          name: formData.name,
          cnpj: formData.cnpj || null,
          phone: formData.phone || null,
          email: formData.email || null,
          logo_url: formData.logo_url || null,
          address_street: formData.address_street || null,
          address_number: formData.address_number || null,
          address_neighborhood: formData.address_neighborhood || null,
          address_city: formData.address_city || null,
          address_state: formData.address_state || null,
          address_cep: formData.address_cep || null,
        })
        .eq('id', id)
        .select()
        .single();
      
      if (updateError) throw updateError;
      
      setEstablishment(data);
      
      toast({
        title: "Estabelecimento atualizado",
        description: "As informações foram salvas com sucesso.",
      });
      
      return data;
    } catch (err: any) {
      console.error('Error updating establishment:', err);
      toast({
        title: "Erro ao atualizar estabelecimento",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const saveEstablishment = async (formData: EstablishmentFormData) => {
    if (establishment?.id) {
      return updateEstablishment(establishment.id, formData);
    } else {
      return createEstablishment(formData);
    }
  };

  return {
    establishment,
    isLoading,
    error,
    fetchEstablishment,
    saveEstablishment,
    updateEstablishment,
    createEstablishment
  };
};
