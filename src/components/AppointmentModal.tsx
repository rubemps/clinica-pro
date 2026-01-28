import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { X, Calendar as CalendarIcon, CheckCircle, User as UserIcon, Briefcase, Clock, FileText, Loader2 } from "lucide-react";
import { PatientAutocomplete } from "@/components/forms/PatientAutocomplete";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useCustomizationContext } from "@/contexts/CustomizationContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useProfiles, Profile } from "@/hooks/useProfiles";
import { useSupabaseServices, Service } from "@/hooks/useSupabaseServices";
import { useSupabaseSchedule } from "@/hooks/useSupabaseSchedule";
import { useAppointments } from "@/hooks/useAppointments";
import { Card, CardContent } from "./ui/card";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Appointment } from "@/pages/Schedule";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const appointmentSchema = z.object({
  patient: z.string().min(1, "O nome do paciente é obrigatório."),
  patientId: z.string().optional(),
  notes: z.string().optional(),
  attendant: z.custom<Profile>().refine(u => !!u?.id, { message: "O atendente é obrigatório." }),
  service: z.custom<Service>().refine(s => !!s?.id, { message: "O serviço é obrigatório." }),
  time: z.string().min(1, "O horário é obrigatório."),
  status: z.enum(['confirmed', 'pending', 'cancelled', 'completed']),
  date: z.date(),
});

type AppointmentFormValues = z.infer<typeof appointmentSchema>;

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (appointment: any) => void;
  selectedDate: Date;
  appointmentToEdit?: Appointment | null;
}

const steps = [
  { id: 1, name: 'Paciente', icon: FileText },
  { id: 2, name: 'Atendente', icon: UserIcon },
  { id: 3, name: 'Serviço', icon: Briefcase },
  { id: 4, name: 'Horário', icon: Clock },
  { id: 5, name: 'Revisão', icon: CheckCircle },
];

export const AppointmentModal = ({
  isOpen,
  onClose,
  onSubmit,
  selectedDate,
  appointmentToEdit
}: AppointmentModalProps) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { customizationData } = useCustomizationContext();

  // Usar hooks do Supabase
  const { profiles, isLoading: profilesLoading } = useProfiles();
  const { services, isLoading: servicesLoading } = useSupabaseServices();
  const { timeSlots, assignments, isLoading: scheduleLoading } = useSupabaseSchedule();
  const { appointments: existingAppointments, isLoading: appointmentsLoading } = useAppointments();

  // Filtrar apenas atendentes que são do tipo 'user' e estão ativos
  const attendants = useMemo(() =>
    profiles.filter(p => p.is_active && p.role === 'user'),
    [profiles]
  );

  // Filtrar apenas serviços disponíveis
  const availableServices = useMemo(() =>
    services.filter(s => s.is_available),
    [services]
  );

  const isEditMode = !!appointmentToEdit;
  // Loading apenas afeta steps que precisam dos dados (2, 3, 4)
  const isDataLoading = profilesLoading || servicesLoading || scheduleLoading || appointmentsLoading;

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema.partial()),
    defaultValues: {
      patient: '',
      notes: '',
      status: 'confirmed',
      date: selectedDate,
    }
  });

  const { reset, setValue, watch } = form;

  // Inicializar form apenas quando modal abre (sem depender de isLoading)
  useEffect(() => {
    if (isOpen && !hasInitialized) {
      if (isEditMode && appointmentToEdit) {
        reset({
          patient: appointmentToEdit.patient,
          notes: appointmentToEdit.notes || '',
          status: appointmentToEdit.status,
          date: new Date(appointmentToEdit.date),
          time: appointmentToEdit.time,
          attendant: undefined,
          service: undefined,
        });
      } else {
        reset({
          status: 'confirmed',
          date: selectedDate,
          notes: '',
          patient: '',
          attendant: undefined,
          service: undefined,
          time: undefined,
        });
      }
      setHasInitialized(true);
    }

    if (!isOpen) {
      setHasInitialized(false);
    }
  }, [isOpen, hasInitialized, isEditMode, selectedDate, reset, appointmentToEdit]);

  // Atualizar attendant e service após carregar dados (para modo edição)
  useEffect(() => {
    if (isOpen && isEditMode && appointmentToEdit && !isDataLoading && hasInitialized) {
      const attendant = attendants.find(a => a.user_id === appointmentToEdit.attendantId);
      const service = services.find(s => s.id === appointmentToEdit.serviceId);
      if (attendant) setValue('attendant', attendant, { shouldValidate: false });
      if (service) setValue('service', service, { shouldValidate: false });
    }
  }, [isOpen, isEditMode, appointmentToEdit, isDataLoading, hasInitialized, attendants, services, setValue]);

  // UseEffect separado para atualizar apenas a data quando selectedDate muda
  useEffect(() => {
    if (isOpen && !isEditMode && hasInitialized) {
      setValue('date', selectedDate, { shouldValidate: false });
    }
  }, [selectedDate, isOpen, isEditMode, hasInitialized, setValue]);

  const selectedAttendantId = watch('attendant')?.user_id;
  const formDate = watch('date');

  // Buscar horários disponíveis para o atendente selecionado
  const availableTimeSlots = useMemo(() => {
    if (!selectedAttendantId || !formDate) {
      console.log('[Debug TimeSlots] Missing data:', { selectedAttendantId, formDate });
      return [];
    }

    // date-fns retorna "segunda-feira", precisamos converter para "Segunda"
    const dayOfWeekFull = format(formDate, "EEEE", { locale: ptBR }); // "segunda-feira"
    const dayOfWeekShort = dayOfWeekFull.split('-')[0]; // "segunda"
    const capitalizedDayOfWeek = dayOfWeekShort.charAt(0).toUpperCase() + dayOfWeekShort.slice(1); // "Segunda"

    console.log('[Debug TimeSlots] Day calculation:', { dayOfWeekFull, dayOfWeekShort, capitalizedDayOfWeek });
    console.log('[Debug TimeSlots] All timeSlots:', timeSlots);
    console.log('[Debug TimeSlots] All assignments:', assignments);

    // Formatar a data para comparação (YYYY-MM-DD)
    const formattedDate = format(formDate, "yyyy-MM-dd");

    // Buscar appointments existentes para este atendente nesta data específica
    // Excluir o appointment sendo editado (se houver)
    const occupiedTimes = existingAppointments
      .filter(apt =>
        apt.attendant_id === selectedAttendantId &&
        apt.appointment_date === formattedDate &&
        apt.status !== 'cancelled' &&
        (!isEditMode || apt.id !== appointmentToEdit?.id?.toString())
      )
      .map(apt => apt.appointment_time);

    // Buscar assignments do atendente
    const attendantAssignments = assignments.filter(a => a.attendant_id === selectedAttendantId);

    console.log('[Debug TimeSlots] selectedAttendantId:', selectedAttendantId);
    console.log('[Debug TimeSlots] attendantAssignments:', attendantAssignments);

    let slotsForDay: typeof timeSlots;

    if (attendantAssignments.length === 0) {
      // Se não há assignments específicos, mostrar todos os time slots disponíveis para o dia
      slotsForDay = timeSlots.filter(ts =>
        ts.is_available && ts.days.includes(capitalizedDayOfWeek)
      );
      console.log('[Debug TimeSlots] No assignments, using all slots for day:', slotsForDay);
    } else {
      // Filtrar time slots que o atendente tem atribuído
      const assignedSlotIds = attendantAssignments.map(a => a.time_slot_id);
      console.log('[Debug TimeSlots] assignedSlotIds:', assignedSlotIds);
      slotsForDay = timeSlots.filter(ts => {
        const matchesSlot = assignedSlotIds.includes(ts.id);
        const isAvailable = ts.is_available;
        const matchesDay = ts.days.includes(capitalizedDayOfWeek);
        console.log(`[Debug TimeSlots] Slot ${ts.time}:`, { id: ts.id, matchesSlot, isAvailable, days: ts.days, matchesDay });
        return matchesSlot && isAvailable && matchesDay;
      });
    }

    console.log('[Debug TimeSlots] slotsForDay after filter:', slotsForDay);
    console.log('[Debug TimeSlots] occupiedTimes:', occupiedTimes);

    // Remover horários já ocupados para a data específica
    const result = slotsForDay.filter(slot => !occupiedTimes.includes(slot.time));
    console.log('[Debug TimeSlots] Final result:', result);
    return result;
  }, [selectedAttendantId, formDate, assignments, timeSlots, existingAppointments, isEditMode, appointmentToEdit]);

  const handleNext = async () => {
    let fieldsToValidate: (keyof AppointmentFormValues)[] = [];
    if (currentStep === 1) fieldsToValidate = ['patient'];
    if (currentStep === 4) fieldsToValidate = ['time'];

    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => setCurrentStep(prev => prev - 1);

  const onFinalSubmit = async (data: AppointmentFormValues) => {
    setIsSubmitting(true);

    try {
      let patientId = data.patientId;

      // Se não tem patientId, criar o paciente automaticamente
      if (!patientId && data.patient.trim()) {
        const { data: { user } } = await supabase.auth.getUser();

        const { data: newPatient, error: patientError } = await supabase
          .from('patients')
          .insert([{
            name: data.patient.trim(),
            status: 'pending',
            created_by: user?.id
          }])
          .select('id')
          .single();

        if (patientError) {
          console.error('Error creating patient:', patientError);
          toast({
            title: "Erro ao criar paciente",
            description: patientError.message,
            variant: "destructive"
          });
          setIsSubmitting(false);
          return;
        }

        patientId = newPatient.id;
        toast({
          title: "Paciente registrado",
          description: `${data.patient} foi adicionado. Complete o cadastro na aba Pacientes.`,
        });
      }

      const submissionData = {
        patient: data.patient,
        patientId,
        notes: data.notes,
        status: data.status,
        date: data.date!,
        time: data.time!,
        attendantId: data.attendant?.user_id,
        attendantName: data.attendant?.name,
        serviceId: data.service?.id,
        serviceName: data.service?.name,
        type: data.service?.name,
        duration: data.service?.duration_minutes || 60,
      };

      onSubmit(submissionData);
      setCurrentStep(1);
      onClose();
    } catch (error) {
      console.error('Error submitting appointment:', error);
      toast({
        title: "Erro ao agendar",
        description: "Ocorreu um erro ao criar o agendamento.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        setCurrentStep(1);
        onClose();
      }
    }}>
      <DialogContent className="sm:max-w-[640px] max-h-[92vh] overflow-y-auto p-0 gap-0 border-0 shadow-2xl rounded-3xl overflow-hidden [&>button:last-child]:hidden">
        {/* Banner de Header Estilizado */}
        <div className="p-6 text-white relative overflow-hidden" style={{ backgroundColor: customizationData?.primaryColor }}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors duration-200 group"
          >
            <X className="w-5 h-5 text-white/70 group-hover:text-white" />
          </button>
          <div className="absolute inset-0 bg-gradient-to-br from-black/0 to-black/30 pointer-events-none" />

          <div className="relative z-10">
            <DialogTitle className="text-xl font-bold tracking-tight mb-1">
              {isEditMode ? 'Editar Agendamento' : 'Novo Agendamento'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Formulário para agendar ou editar uma consulta médica.
            </DialogDescription>
            <div className="flex items-center gap-2 text-white/80 text-sm font-medium">
              <CalendarIcon className="w-4 h-4" />
              <span>
                {formDate ? format(formDate, "EEEE, dd 'de' MMMM", { locale: ptBR }) : "Selecionando data..."}
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {/* Indicador de Passos Premium */}
          <div className="flex items-center justify-between px-2">
            {steps.map((step, index) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              const StepIcon = step.icon;
              return (
                <div key={step.id} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1.5 group cursor-default">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300",
                        isActive ? "bg-primary text-white shadow-lg shadow-primary/20 scale-110" :
                          isCompleted ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                      )}
                      style={isActive ? { backgroundColor: customizationData?.primaryColor } : {}}
                    >
                      {isCompleted ? <CheckCircle className="w-5 h-5" /> : <StepIcon className="w-5 h-5" />}
                    </div>
                    {isActive && (
                      <span className="text-[10px] font-black uppercase tracking-widest text-primary" style={{ color: customizationData?.primaryColor }}>
                        {step.name}
                      </span>
                    )}
                  </div>
                  {index < steps.length - 1 && (
                    <div className="flex-1 h-1 mx-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-500 ease-in-out"
                        style={{
                          width: isCompleted ? "100%" : "0%",
                          backgroundColor: customizationData?.primaryColor
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="min-h-[320px]">
            {isDataLoading && currentStep >= 2 && currentStep <= 4 ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-10 h-10 animate-spin text-primary" style={{ color: customizationData?.primaryColor }} />
                <p className="text-sm font-medium text-muted-foreground animate-pulse">Sincronizando disponibilidade...</p>
              </div>
            ) : (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onFinalSubmit)} className="space-y-6">
                  {currentStep === 1 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Paciente *</Label>
                        <PatientAutocomplete
                          value={form.watch('patient') || ''}
                          onChange={(name, patientId) => {
                            form.setValue('patient', name, { shouldValidate: true });
                            form.setValue('patientId', patientId);
                          }}
                          placeholder="Quem vamos atender hoje?"
                          autoFocus
                        />
                        {form.formState.errors.patient && (
                          <p className="text-destructive text-xs font-medium">{form.formState.errors.patient.message}</p>
                        )}
                      </div>
                      <FormField
                        control={form.control}
                        name="notes"
                        render={({ field }) => (
                          <div className="space-y-2">
                            <Label htmlFor="notes-field" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Observações Internas</Label>
                            <Textarea
                              id="notes-field"
                              placeholder="Algum detalhe importante para este atendimento?"
                              className="min-h-[120px] resize-none border-border/50 bg-muted/20 focus:bg-background transition-colors"
                              {...field}
                              value={field.value || ''}
                            />
                          </div>
                        )}
                      />
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Escolha o Profissional</h3>
                        <Badge variant="outline" className="font-mono text-[10px]">{attendants.length} Disponíveis</Badge>
                      </div>

                      {attendants.length === 0 ? (
                        <div className="text-center py-12 bg-muted/30 rounded-3xl border border-dashed">
                          <UserIcon className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
                          <p className="text-sm text-muted-foreground">Nenhum profissional habilitado encontrado.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3 max-h-[340px] overflow-y-auto p-1 pr-2 custom-scrollbar">
                          {attendants.map(attendant => {
                            const isSelected = form.watch('attendant')?.id === attendant.id;
                            return (
                              <button
                                key={attendant.id}
                                type="button"
                                onClick={() => {
                                  form.setValue('attendant', attendant, { shouldValidate: true });
                                  setCurrentStep(3);
                                }}
                                className={cn(
                                  "group relative flex flex-col items-center p-4 rounded-2xl border transition-all duration-200 text-center",
                                  isSelected ? "border-primary bg-primary/5 ring-1 ring-primary shadow-sm" :
                                    "border-border/50 hover:border-primary/30 hover:bg-muted/30"
                                )}
                              >
                                {isSelected && (
                                  <div className="absolute top-2 right-2 text-primary" style={{ color: customizationData?.primaryColor }}>
                                    <CheckCircle className="w-4 h-4 fill-current bg-white rounded-full" />
                                  </div>
                                )}
                                <div className={cn(
                                  "w-12 h-12 rounded-full flex items-center justify-center mb-3 transition-transform group-hover:scale-110",
                                  isSelected ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                                )}>
                                  <UserIcon className="w-6 h-6" />
                                </div>
                                <p className="text-sm font-bold truncate w-full">{attendant.name}</p>
                                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight truncate w-full">
                                  {attendant.position || 'Profissional'}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">O que faremos hoje?</h3>
                        <Badge variant="outline" className="font-mono text-[10px]">{availableServices.length} Serviços</Badge>
                      </div>

                      <div className="grid gap-3 max-h-[340px] overflow-y-auto p-1 pr-2 custom-scrollbar">
                        {availableServices.map(service => {
                          const isSelected = form.watch('service')?.id === service.id;
                          return (
                            <button
                              key={service.id}
                              type="button"
                              onClick={() => {
                                form.setValue('service', service, { shouldValidate: true });
                                setCurrentStep(4);
                              }}
                              className={cn(
                                "group relative flex items-center p-4 rounded-2xl border transition-all duration-200 text-left gap-4",
                                isSelected ? "border-primary bg-primary/5 ring-1 ring-primary shadow-sm" :
                                  "border-border/50 hover:border-primary/30 hover:bg-muted/30"
                              )}
                            >
                              <div className={cn(
                                "w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all",
                                isSelected ? "bg-primary text-white" : "bg-muted text-muted-foreground group-hover:bg-primary/10"
                              )} style={isSelected ? { backgroundColor: customizationData?.primaryColor } : {}}>
                                <Briefcase className="w-6 h-6" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-sm truncate">{service.name}</p>
                                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {service.duration_minutes}min</span>
                                  <span className="font-black text-foreground">R$ {service.price.toFixed(2)}</span>
                                </div>
                              </div>
                              {isSelected && <CheckCircle className="w-5 h-5 text-primary" style={{ color: customizationData?.primaryColor }} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {currentStep === 4 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Dia</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className="w-full justify-start text-left font-bold border-border/50 bg-muted/10 h-11 rounded-xl"
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" style={{ color: customizationData?.primaryColor }} />
                                {watch('date') ? format(watch('date'), "PPP", { locale: ptBR }) : "Escolher dia"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0 z-50 rounded-2xl shadow-2xl border-0 overflow-hidden" align="start">
                              <Calendar
                                mode="single"
                                selected={watch('date')}
                                onSelect={(date) => date && setValue('date', date)}
                                locale={ptBR}
                                className="pointer-events-auto"
                              />
                            </PopoverContent>
                          </Popover>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Status Inicial</Label>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              type="button"
                              variant={watch('status') === 'confirmed' ? 'default' : 'outline'}
                              onClick={() => setValue('status', 'confirmed')}
                              className="h-11 rounded-xl text-xs font-bold"
                              style={watch('status') === 'confirmed' ? { backgroundColor: customizationData?.primaryColor } : {}}
                            >Confirmado</Button>
                            <Button
                              type="button"
                              variant={watch('status') === 'pending' ? 'default' : 'outline'}
                              onClick={() => setValue('status', 'pending')}
                              className="h-11 rounded-xl text-xs font-bold"
                            >Pendente</Button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Horários Disponíveis</Label>
                          <Badge variant="outline" className="text-[10px] font-mono">{availableTimeSlots.length} Slots</Badge>
                        </div>

                        {availableTimeSlots.length > 0 ? (
                          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-[200px] overflow-y-auto p-1 pr-2 custom-scrollbar">
                            {availableTimeSlots.map(slot => {
                              const isSelected = watch('time') === slot.time;
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() => form.setValue('time', slot.time, { shouldValidate: true })}
                                  className={cn(
                                    "h-10 flex items-center justify-center rounded-xl text-sm font-black transition-all",
                                    isSelected
                                      ? "bg-primary text-white shadow-md scale-105"
                                      : "bg-muted/50 hover:bg-primary/10 text-muted-foreground hover:text-primary"
                                  )}
                                  style={isSelected ? { backgroundColor: customizationData?.primaryColor } : {}}
                                >
                                  {slot.time}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-center py-10 bg-muted/20 rounded-2xl border border-dashed">
                            <Clock className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                            <p className="text-xs text-muted-foreground font-medium">Sem horários para este profissional no dia.</p>
                          </div>
                        )}
                        {form.formState.errors.time && <p className="text-destructive text-xs font-bold">{form.formState.errors.time.message}</p>}
                      </div>
                    </div>
                  )}

                  {currentStep === 5 && (
                    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-400">
                      <div className="text-center space-y-1">
                        <h3 className="text-lg font-black tracking-tight">Tudo pronto?</h3>
                        <p className="text-sm text-muted-foreground">Confira os detalhes rápidos abaixo</p>
                      </div>

                      <div className="relative group">
                        <div className="absolute inset-0 bg-primary/5 rounded-3xl -rotate-1 group-hover:rotate-0 transition-transform" />
                        <Card className="relative border-2 border-border/50 rounded-3xl overflow-hidden shadow-none border-dashed bg-background">
                          <CardContent className="p-6 space-y-4">
                            <div className="flex items-center gap-4 border-b pb-4">
                              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                                <UserIcon className="w-6 h-6 text-primary" style={{ color: customizationData?.primaryColor }} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Paciente</p>
                                <p className="font-bold text-lg truncate">{watch('patient')}</p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                              <div className="space-y-1">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Procedimento</p>
                                <p className="font-bold text-sm">{watch('service')?.name}</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Responsável</p>
                                <p className="font-bold text-sm">{watch('attendant')?.name}</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Data</p>
                                <p className="font-bold text-sm">{formDate ? format(formDate, "dd/MM/yyyy") : '-'}</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Horário</p>
                                <p className="font-black text-primary text-lg" style={{ color: customizationData?.primaryColor }}>{watch('time')}</p>
                              </div>
                            </div>

                            {watch('notes') && (
                              <div className="pt-2 border-t mt-4">
                                <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest mb-1">Notas</p>
                                <p className="text-xs italic text-muted-foreground line-clamp-2">"{watch('notes')}"</p>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-4">
                    {currentStep > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleBack}
                        className="h-12 px-6 rounded-xl font-bold uppercase text-[11px] tracking-widest hover:bg-muted"
                      >
                        Voltar
                      </Button>
                    ) : <div />}

                    <div className="flex gap-3">
                      {(currentStep === 1 || currentStep === 4) && (
                        <Button
                          type="button"
                          className="h-12 px-8 rounded-xl font-bold uppercase text-[11px] tracking-widest text-white shadow-lg transition-transform active:scale-95"
                          style={{ backgroundColor: customizationData?.primaryColor }}
                          onClick={handleNext}
                        >
                          Avançar
                        </Button>
                      )}

                      {currentStep === 5 && (
                        <Button
                          type="submit"
                          disabled={isSubmitting}
                          className="h-12 px-10 rounded-xl font-bold uppercase text-[11px] tracking-widest text-white shadow-xl shadow-primary/20 transition-all hover:scale-[1.02] active:scale-95"
                          style={{ backgroundColor: customizationData?.primaryColor }}
                        >
                          {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : (isEditMode ? 'Salvar Alterações' : 'Confirmar Agendamento')}
                        </Button>
                      )}
                    </div>
                  </div>
                </form>
              </Form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};