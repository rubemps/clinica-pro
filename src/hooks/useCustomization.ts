import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export interface Customization {
  id: string;
  app_name: string;
  app_subtitle: string | null;
  logo_url: string | null;
  primary_color: string | null;
  sidebar_style: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomizationFormData {
  app_name: string;
  app_subtitle: string;
  logo_url: string;
  primary_color: string;
  sidebar_style: string;
}

export const useCustomization = () => {
  const [customization, setCustomization] = useState<Customization | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCustomization = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('customization')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (fetchError) {
        throw fetchError;
      }

      setCustomization(data);
    } catch (err) {
      console.error('Error fetching customization:', err);
      setError('Erro ao carregar personalização');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomization();
  }, [fetchCustomization]);

  const saveCustomization = async (formData: CustomizationFormData) => {
    try {
      if (customization?.id) {
        // Update existing
        const { error: updateError } = await supabase
          .from('customization')
          .update({
            app_name: formData.app_name,
            app_subtitle: formData.app_subtitle || null,
            logo_url: formData.logo_url || null,
            primary_color: formData.primary_color || null,
            sidebar_style: formData.sidebar_style || null,
          })
          .eq('id', customization.id);

        if (updateError) throw updateError;

        toast({
          title: 'Personalização salva',
          description: 'As configurações foram atualizadas com sucesso.',
        });
      } else {
        // Create new
        const { error: insertError } = await supabase
          .from('customization')
          .insert({
            app_name: formData.app_name,
            app_subtitle: formData.app_subtitle || null,
            logo_url: formData.logo_url || null,
            primary_color: formData.primary_color || null,
            sidebar_style: formData.sidebar_style || null,
          });

        if (insertError) throw insertError;

        toast({
          title: 'Personalização criada',
          description: 'As configurações foram salvas com sucesso.',
        });
      }

      await fetchCustomization();
      return true;
    } catch (err) {
      console.error('Error saving customization:', err);
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível salvar as configurações.',
        variant: 'destructive',
      });
      return false;
    }
  };

  return {
    customization,
    isLoading,
    error,
    fetchCustomization,
    saveCustomization,
  };
};
