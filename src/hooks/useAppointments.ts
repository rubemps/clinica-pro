import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Appointment {
  id: string;
  patient_id: string | null;
  patient_name: string;
  attendant_id: string | null;
  attendant_name: string | null;
  service_id: string | null;
  service_name: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number | null;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  type: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export const useAppointments = () => {
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAppointments = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const { data, error: fetchError } = await supabase
        .from('appointments')
        .select('*')
        .order('appointment_date', { ascending: true })
        .order('appointment_time', { ascending: true });
      
      if (fetchError) throw fetchError;
      
      setAppointments(data || []);
    } catch (err: any) {
      console.error('Error fetching appointments:', err);
      setError(err.message);
      toast({
        title: "Erro ao carregar agendamentos",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const addAppointment = async (appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error: insertError } = await supabase
        .from('appointments')
        .insert([{ ...appointmentData, created_by: user?.id }])
        .select()
        .single();
      
      if (insertError) throw insertError;
      
      setAppointments(prev => [...prev, data].sort((a, b) => {
        const dateCompare = a.appointment_date.localeCompare(b.appointment_date);
        if (dateCompare !== 0) return dateCompare;
        return a.appointment_time.localeCompare(b.appointment_time);
      }));
      
      toast({
        title: "Agendamento criado",
        description: `Consulta agendada para ${appointmentData.patient_name}.`,
      });
      
      return data;
    } catch (err: any) {
      console.error('Error adding appointment:', err);
      toast({
        title: "Erro ao criar agendamento",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const updateAppointment = async (id: string, updates: Partial<Appointment>) => {
    try {
      const { data, error: updateError } = await supabase
        .from('appointments')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (updateError) throw updateError;
      
      setAppointments(prev => prev.map(a => a.id === id ? data : a));
      
      toast({
        title: "Agendamento atualizado",
        description: "As informações foram atualizadas com sucesso.",
      });
      
      return data;
    } catch (err: any) {
      console.error('Error updating appointment:', err);
      toast({
        title: "Erro ao atualizar agendamento",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  const deleteAppointment = async (id: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('appointments')
        .delete()
        .eq('id', id);
      
      if (deleteError) throw deleteError;
      
      setAppointments(prev => prev.filter(a => a.id !== id));
      
      toast({
        title: "Agendamento removido",
        description: "O agendamento foi removido do sistema.",
      });
    } catch (err: any) {
      console.error('Error deleting appointment:', err);
      toast({
        title: "Erro ao remover agendamento",
        description: err.message,
        variant: "destructive"
      });
      throw err;
    }
  };

  return {
    appointments,
    isLoading,
    error,
    fetchAppointments,
    addAppointment,
    updateAppointment,
    deleteAppointment
  };
};
