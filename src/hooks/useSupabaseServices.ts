import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Service {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceAssignment {
  id: string;
  service_id: string;
  attendant_id: string;
  attendant_name: string;
  assigned_at: string;
}

export const useSupabaseServices = () => {
  const { toast } = useToast();
  const [services, setServices] = useState<Service[]>([]);
  const [serviceAssignments, setServiceAssignments] = useState<ServiceAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchServices = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const [servicesResult, assignmentsResult] = await Promise.all([
        supabase.from('services').select('*').order('name', { ascending: true }),
        supabase.from('service_assignments').select('*')
      ]);
      
      if (servicesResult.error) throw servicesResult.error;
      if (assignmentsResult.error) throw assignmentsResult.error;
      
      setServices(servicesResult.data || []);
      setServiceAssignments(assignmentsResult.data || []);
    } catch (err: any) {
      console.error('Error fetching services:', err);
      setError(err.message);
      toast({
        title: "Erro ao carregar serviços",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const addService = async (serviceData: Omit<Service, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data, error: insertError } = await supabase
        .from('services')
        .insert([serviceData])
        .select()
        .single();
      
      if (insertError) throw insertError;
      
      setServices(prev => [...prev, data]);
      
      toast({
        title: "Serviço adicionado",
        description: `${data.name} foi adicionado com sucesso.`,
      });
      
      return data;
    } catch (err: any) {
      console.error('Error adding service:', err);
      toast({
        title: "Erro ao adicionar serviço",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const updateService = async (id: string, updates: Partial<Service>) => {
    try {
      const { data, error: updateError } = await supabase
        .from('services')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (updateError) throw updateError;
      
      setServices(prev => prev.map(s => s.id === id ? data : s));
      
      toast({
        title: "Serviço atualizado",
        description: "As informações foram atualizadas com sucesso.",
      });
      
      return data;
    } catch (err: any) {
      console.error('Error updating service:', err);
      toast({
        title: "Erro ao atualizar serviço",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const deleteService = async (id: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('services')
        .delete()
        .eq('id', id);
      
      if (deleteError) throw deleteError;
      
      setServices(prev => prev.filter(s => s.id !== id));
      
      toast({
        title: "Serviço removido",
        description: "O serviço foi removido do sistema.",
      });
    } catch (err: any) {
      console.error('Error deleting service:', err);
      toast({
        title: "Erro ao remover serviço",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const assignService = async (serviceId: string, attendantId: string, attendantName: string) => {
    try {
      const { data, error: insertError } = await supabase
        .from('service_assignments')
        .insert([{ service_id: serviceId, attendant_id: attendantId, attendant_name: attendantName }])
        .select()
        .single();
      
      if (insertError) throw insertError;
      
      setServiceAssignments(prev => [...prev, data]);
      
      toast({
        title: "Serviço atribuído",
        description: `Serviço atribuído a ${attendantName}.`,
      });
      
      return data;
    } catch (err: any) {
      console.error('Error assigning service:', err);
      toast({
        title: "Erro ao atribuir serviço",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const removeServiceAssignment = async (assignmentId: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('service_assignments')
        .delete()
        .eq('id', assignmentId);
      
      if (deleteError) throw deleteError;
      
      setServiceAssignments(prev => prev.filter(a => a.id !== assignmentId));
      
      toast({
        title: "Atribuição removida",
        description: "A atribuição foi removida com sucesso.",
      });
    } catch (err: any) {
      console.error('Error removing service assignment:', err);
      toast({
        title: "Erro ao remover atribuição",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  return {
    services,
    serviceAssignments,
    isLoading,
    error,
    fetchServices,
    addService,
    updateService,
    deleteService,
    assignService,
    removeServiceAssignment
  };
};
