import { useState, useEffect, useMemo } from "react";
import { Calendar as CalendarIcon, Clock, Plus, User as UserIcon, Briefcase, List, LayoutGrid, CheckCircle, AlertCircle, XCircle, Printer, Kanban } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from "@/components/ui/pagination";
import { AppointmentModal } from "@/components/AppointmentModal";
import { AppointmentCard } from "@/components/AppointmentCard";
import { StatusUpdateModal } from "@/components/StatusUpdateModal";
import { KanbanBoard } from "@/components/schedule/KanbanBoard";
import { format, isToday, isSameDay, parseISO, startOfWeek, endOfWeek, eachDayOfInterval, addDays, isSameWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAppointments, Appointment as SupabaseAppointment } from "@/hooks/useAppointments";
import { useCustomizationContext } from "@/contexts/CustomizationContext";
import { cn } from "@/lib/utils";
export interface Appointment {
  id: number | string;
  time: string;
  patient: string;
  type: string;
  duration: number;
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  date: Date;
  notes?: string;
  attendantId?: string;
  attendantName?: string;
  serviceId?: string;
  serviceName?: string;
}

const Schedule = () => {
  const isMobile = useIsMobile();
  const { appointments: supabaseAppointments, isLoading, addAppointment, updateAppointment, deleteAppointment } = useAppointments();
  const { customizationData } = useCustomizationContext();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;
  const [statusUpdateAppointment, setStatusUpdateAppointment] = useState<Appointment | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [viewMode, setViewMode] = useState<"day" | "week" | "kanban">("day");

  // Transform Supabase appointments to local format
  const appointments: Appointment[] = useMemo(() => {
    return supabaseAppointments.map(apt => ({
      id: apt.id,
      time: apt.appointment_time,
      patient: apt.patient_name,
      type: apt.type || 'Consulta',
      duration: apt.duration_minutes || 60,
      status: apt.status as 'confirmed' | 'pending' | 'cancelled' | 'completed',
      date: parseISO(apt.appointment_date),
      notes: apt.notes || undefined,
      attendantId: apt.attendant_id || undefined,
      attendantName: apt.attendant_name || undefined,
      serviceId: apt.service_id || undefined,
      serviceName: apt.service_name || undefined
    }));
  }, [supabaseAppointments]);

  // Get week days
  const weekDays = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end: addDays(start, 6) });
  }, [selectedDate]);

  // Filter appointments based on view mode, tab and search
  const filteredAppointments = useMemo(() => {
    let result = appointments;

    // Filter by selected date (always filter by selected day, even in week view)
    result = result.filter(apt => isSameDay(apt.date, selectedDate));

    // Filter by status tab
    if (activeTab !== "all") {
      result = result.filter(apt => apt.status === activeTab);
    }

    // Sort by time
    return result.sort((a, b) => a.time.localeCompare(b.time));
  }, [appointments, selectedDate, activeTab]);

  // Kanban appointments - show all appointments from the selected week, not just the selected day
  const kanbanAppointments = useMemo(() => {
    let result = appointments.filter(apt => isSameWeek(apt.date, selectedDate, { weekStartsOn: 0 }));

    // Sort by date then time
    return result.sort((a, b) => {
      const dateCompare = a.date.getTime() - b.date.getTime();
      if (dateCompare !== 0) return dateCompare;
      return a.time.localeCompare(b.time);
    });
  }, [appointments, selectedDate]);

  // Stats - baseado no modo de visualização atual
  const statsAppointments = useMemo(() => {
    if (viewMode === "day") {
      return appointments.filter(apt => isSameDay(apt.date, selectedDate));
    } else {
      // Para a view semanal, contar todos da semana
      return appointments.filter(apt => isSameWeek(apt.date, selectedDate, { weekStartsOn: 0 }));
    }
  }, [appointments, selectedDate, viewMode]);

  // Contagem de agendamentos da semana para exibir no badge
  const weekAppointmentsCount = useMemo(() => {
    return appointments.filter(apt => isSameWeek(apt.date, selectedDate, { weekStartsOn: 0 })).length;
  }, [appointments, selectedDate]);

  const confirmedCount = statsAppointments.filter(apt => apt.status === 'confirmed').length;
  const pendingCount = statsAppointments.filter(apt => apt.status === 'pending').length;
  const cancelledCount = statsAppointments.filter(apt => apt.status === 'cancelled').length;
  const completedCount = statsAppointments.filter(apt => apt.status === 'completed').length;

  // Pagination
  const totalPages = Math.ceil(filteredAppointments.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedAppointments = filteredAppointments.slice(startIndex, startIndex + itemsPerPage);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedDate, viewMode]);

  const handleCreateAppointment = async (appointmentData: any) => {
    try {
      await addAppointment({
        patient_id: appointmentData.patientId || null,
        patient_name: appointmentData.patient,
        attendant_id: appointmentData.attendantId || null,
        attendant_name: appointmentData.attendantName || null,
        service_id: appointmentData.serviceId || null,
        service_name: appointmentData.serviceName || null,
        appointment_date: format(appointmentData.date, 'yyyy-MM-dd'),
        appointment_time: appointmentData.time,
        duration_minutes: appointmentData.duration || 60,
        status: 'pending',
        type: appointmentData.type || null,
        notes: appointmentData.notes || null
      });
      setIsAppointmentModalOpen(false);
    } catch (error) {
      console.error('Error creating appointment:', error);
    }
  };

  const handleEditAppointment = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setIsAppointmentModalOpen(true);
  };

  const handleUpdateAppointment = async (updatedAppointment: Appointment) => {
    try {
      await updateAppointment(updatedAppointment.id.toString(), {
        patient_name: updatedAppointment.patient,
        attendant_id: updatedAppointment.attendantId || null,
        attendant_name: updatedAppointment.attendantName || null,
        service_id: updatedAppointment.serviceId || null,
        service_name: updatedAppointment.serviceName || null,
        appointment_date: format(updatedAppointment.date, 'yyyy-MM-dd'),
        appointment_time: updatedAppointment.time,
        duration_minutes: updatedAppointment.duration,
        type: updatedAppointment.type || null,
        notes: updatedAppointment.notes || null
      });
      setIsAppointmentModalOpen(false);
      setEditingAppointment(null);
    } catch (error) {
      console.error('Error updating appointment:', error);
    }
  };

  const handleOpenStatusModal = (appointment: Appointment) => {
    setStatusUpdateAppointment(appointment);
  };

  const handleUpdateStatus = async (appointmentId: number | string, newStatus: 'confirmed' | 'cancelled') => {
    try {
      await updateAppointment(appointmentId.toString(), { status: newStatus });
      setStatusUpdateAppointment(null);
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleKanbanStatusChange = async (appointmentId: number | string, newStatus: 'pending' | 'confirmed' | 'cancelled' | 'completed') => {
    try {
      await updateAppointment(appointmentId.toString(), { status: newStatus });
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleSubmitAppointment = (appointmentData: any) => {
    if (editingAppointment) {
      handleUpdateAppointment({ ...appointmentData, id: editingAppointment.id });
    } else {
      handleCreateAppointment(appointmentData);
    }
  };

  const handleDeleteAppointment = async (id: number | string) => {
    try {
      await deleteAppointment(id.toString());
    } catch (error) {
      console.error('Error deleting appointment:', error);
    }
  };

  const handlePrintSchedule = () => {
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Agenda - ${format(selectedDate, "dd/MM/yyyy")} - ${customizationData.appName || 'Clínica Médica'}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 15px; }
          .header img { max-height: 60px; max-width: 200px; margin-bottom: 10px; }
          .clinic-name { font-size: 20px; font-weight: bold; color: #333; margin-bottom: 4px; }
          .clinic-subtitle { font-size: 12px; color: #666; margin-bottom: 8px; }
          .date { font-size: 18px; font-weight: bold; color: #1a1a1a; margin-top: 10px; }
          .subtitle { font-size: 14px; color: #666; margin-top: 5px; }
          .stats { display: flex; justify-content: space-around; margin: 20px 0; }
          .stat { text-align: center; }
          .stat-number { font-size: 20px; font-weight: bold; color: #4f46e5; }
          .stat-label { font-size: 12px; color: #666; }
          .appointment { border: 1px solid #ddd; margin: 10px 0; padding: 15px; border-radius: 8px; }
          .appointment-time { font-size: 18px; font-weight: bold; color: #333; }
          .appointment-patient { font-size: 16px; margin: 5px 0; }
          .status-confirmed { background-color: #dcfce7; color: #166534; }
          .status-pending { background-color: #fef3c7; color: #92400e; }
          .status-cancelled { background-color: #fee2e2; color: #991b1b; }
          .status-badge { padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; }
          .no-appointments { text-align: center; padding: 40px; color: #666; }
          .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 15px; }
        </style>
      </head>
      <body>
        <div class="header">
          ${customizationData.logoUrl ? `<img src="${customizationData.logoUrl}" alt="Logo" />` : ''}
          <div class="clinic-name">${customizationData.appName || 'Clínica Médica'}</div>
          <div class="clinic-subtitle">${customizationData.appSubtitle || 'Sistema de Gestão Médica'}</div>
          <div class="date">Agenda do Dia</div>
          <div class="subtitle">${format(selectedDate, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</div>
        </div>
        
        <div class="stats">
          <div class="stat">
            <div class="stat-number">${statsAppointments.length}</div>
            <div class="stat-label">Total</div>
          </div>
          <div class="stat">
            <div class="stat-number">${confirmedCount}</div>
            <div class="stat-label">Confirmadas</div>
          </div>
          <div class="stat">
            <div class="stat-number">${pendingCount}</div>
            <div class="stat-label">Pendentes</div>
          </div>
        </div>

        ${statsAppointments.length === 0 ?
        '<div class="no-appointments">Nenhuma consulta agendada</div>' :
        statsAppointments
          .sort((a, b) => a.time.localeCompare(b.time))
          .map(apt => `
              <div class="appointment">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <div class="appointment-time">${apt.time}</div>
                  <span class="status-badge status-${apt.status}">
                    ${apt.status === 'confirmed' ? 'Confirmado' : apt.status === 'pending' ? 'Pendente' : 'Cancelado'}
                  </span>
                </div>
                <div class="appointment-patient"><strong>Paciente:</strong> ${apt.patient}</div>
                ${apt.serviceName ? `<div><strong>Serviço:</strong> ${apt.serviceName}</div>` : ''}
                ${apt.attendantName ? `<div><strong>Atendente:</strong> ${apt.attendantName}</div>` : ''}
              </div>
            `).join('')
      }

        <div class="footer">
          Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const getVisiblePages = () => {
      const pages: (number | string)[] = [];
      const maxVisible = isMobile ? 3 : 5;

      if (totalPages <= maxVisible) {
        for (let i = 1; i <= totalPages; i++) pages.push(i);
      } else {
        if (currentPage <= 3) {
          pages.push(1, 2, 3, '...', totalPages);
        } else if (currentPage >= totalPages - 2) {
          pages.push(1, '...', totalPages - 2, totalPages - 1, totalPages);
        } else {
          pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
        }
      }
      return pages;
    };

    return (
      <Pagination className="mt-4">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
          {getVisiblePages().map((page, index) => (
            <PaginationItem key={index}>
              {page === '...' ? (
                <PaginationEllipsis />
              ) : (
                <PaginationLink
                  onClick={() => setCurrentPage(page as number)}
                  isActive={currentPage === page}
                  className="cursor-pointer"
                >
                  {page}
                </PaginationLink>
              )}
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4 animate-fade-in p-3 md:p-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <Skeleton className="h-80" />
          <div className="lg:col-span-3 space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in p-3 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground">Agenda</h1>
          <p className="text-sm text-muted-foreground">
            {format(selectedDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handlePrintSchedule}>
            <Printer className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">Imprimir</span>
          </Button>
          <Button
            className="clinic-gradient text-white"
            size="sm"
            onClick={() => {
              setEditingAppointment(null);
              setIsAppointmentModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4 mr-2" />
            Novo Agendamento
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            activeTab === "confirmed" && "ring-2 ring-green-500"
          )}
          onClick={() => setActiveTab(activeTab === "confirmed" ? "all" : "confirmed")}
        >
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-green-100">
                <CheckCircle className="w-4 h-4 md:w-5 md:h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{confirmedCount}</p>
                <p className="text-xs text-muted-foreground">Confirmados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            activeTab === "pending" && "ring-2 ring-yellow-500"
          )}
          onClick={() => setActiveTab(activeTab === "pending" ? "all" : "pending")}
        >
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-yellow-100">
                <AlertCircle className="w-4 h-4 md:w-5 md:h-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pendentes</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            activeTab === "completed" && "ring-2 ring-blue-500"
          )}
          onClick={() => setActiveTab(activeTab === "completed" ? "all" : "completed")}
        >
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-blue-100">
                <CheckCircle className="w-4 h-4 md:w-5 md:h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{completedCount}</p>
                <p className="text-xs text-muted-foreground">Finalizados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "cursor-pointer transition-all hover:shadow-md",
            activeTab === "cancelled" && "ring-2 ring-red-500"
          )}
          onClick={() => setActiveTab(activeTab === "cancelled" ? "all" : "cancelled")}
        >
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-red-100">
                <XCircle className="w-4 h-4 md:w-5 md:h-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{cancelledCount}</p>
                <p className="text-xs text-muted-foreground">Cancelados</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* View Tabs */}
      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "day" | "week" | "kanban")} className="w-full">
        <div className="flex items-center w-full border rounded-lg bg-background">
          <TabsList className="h-10 bg-transparent border-0 p-0">
            <TabsTrigger value="day" className="h-10 px-4 rounded-none border-r data-[state=active]:bg-muted">
              <CalendarIcon className="w-4 h-4 mr-2" />
              Dia
            </TabsTrigger>
            <TabsTrigger value="week" className="h-10 px-4 rounded-none border-r data-[state=active]:bg-muted">
              <LayoutGrid className="w-4 h-4 mr-2" />
              Semana
            </TabsTrigger>
            <TabsTrigger value="kanban" className="h-10 px-4 rounded-none border-r data-[state=active]:bg-muted">
              <Kanban className="w-4 h-4 mr-2" />
              Kanban
            </TabsTrigger>
          </TabsList>

          {activeTab !== "all" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab("all")}
              className="text-muted-foreground h-10 rounded-none ml-auto"
            >
              Limpar filtro
            </Button>
          )}
        </div>

        <div className="mt-4 flex flex-col lg:flex-row gap-4">
          {/* Calendar Sidebar - Hidden in Kanban view */}
          {viewMode !== "kanban" && (
            <Card className="shadow-sm lg:w-[280px] lg:min-w-[280px] lg:flex-shrink-0">
              <CardContent className="p-3">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => date && setSelectedDate(date)}
                  locale={ptBR}
                  className="rounded-md border-0 w-full pointer-events-auto"
                  modifiers={{
                    hasAppointments: (date) => appointments.some(apt => isSameDay(apt.date, date))
                  }}
                  modifiersStyles={{
                    hasAppointments: {
                      backgroundColor: 'hsl(var(--primary) / 0.15)',
                      color: 'hsl(var(--primary))',
                      fontWeight: 'bold'
                    }
                  }}
                />
              </CardContent>
            </Card>
          )}

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            <TabsContent value="day" className="mt-0">
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-semibold">
                      Agendamentos do Dia
                    </CardTitle>
                    <Badge variant="secondary">
                      {filteredAppointments.length} {filteredAppointments.length === 1 ? 'agendamento' : 'agendamentos'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0">
                  {filteredAppointments.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 mx-auto bg-muted rounded-full flex items-center justify-center mb-4">
                        <CalendarIcon className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium text-foreground mb-2">
                        Nenhum agendamento
                      </h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Que tal criar um novo agendamento?
                      </p>
                      <Button
                        className="clinic-gradient text-white"
                        onClick={() => {
                          setEditingAppointment(null);
                          setIsAppointmentModalOpen(true);
                        }}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Novo Agendamento
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {paginatedAppointments.map((appointment) => (
                        <AppointmentCard
                          key={appointment.id}
                          appointment={appointment}
                          onEdit={handleEditAppointment}
                          onDelete={handleDeleteAppointment}
                          onStatusChange={handleOpenStatusModal}
                        />
                      ))}
                      {renderPagination()}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="week" className="mt-0">
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-semibold">
                      Semana de {format(weekDays[0], "dd/MM")} a {format(weekDays[6], "dd/MM")}
                    </CardTitle>
                    <Badge variant="secondary">
                      {weekAppointmentsCount} {weekAppointmentsCount === 1 ? 'agendamento' : 'agendamentos'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0">
                  {/* Week Day Headers */}
                  <div className="grid grid-cols-7 gap-1 mb-3">
                    {weekDays.map((day, index) => {
                      const dayAppointments = appointments.filter(apt => isSameDay(apt.date, day));
                      const isSelected = isSameDay(day, selectedDate);
                      const hasAppointments = dayAppointments.length > 0;

                      return (
                        <button
                          key={index}
                          onClick={() => setSelectedDate(day)}
                          className={cn(
                            "p-2 rounded-lg text-center transition-all",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : hasAppointments
                                ? "bg-primary/10 hover:bg-primary/20"
                                : "hover:bg-muted",
                            isToday(day) && !isSelected && "ring-1 ring-primary"
                          )}
                        >
                          <p className="text-xs font-medium">
                            {format(day, "EEE", { locale: ptBR })}
                          </p>
                          <p className={cn(
                            "text-lg font-bold",
                            isSelected ? "text-primary-foreground" : "text-foreground"
                          )}>
                            {format(day, "dd")}
                          </p>
                          {hasAppointments && (
                            <Badge
                              variant={isSelected ? "secondary" : "outline"}
                              className="text-xs mt-1"
                            >
                              {dayAppointments.length}
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Label */}
                  <div className="mb-3 text-sm text-muted-foreground">
                    {format(selectedDate, "EEEE, dd/MM", { locale: ptBR })}
                  </div>

                  {/* Appointments List */}
                  {filteredAppointments.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Nenhum agendamento para {format(selectedDate, "EEEE", { locale: ptBR })}</p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-3 pr-3">
                        {paginatedAppointments.map((appointment) => (
                          <AppointmentCard
                            key={appointment.id}
                            appointment={appointment}
                            onEdit={handleEditAppointment}
                            onDelete={handleDeleteAppointment}
                            onStatusChange={handleOpenStatusModal}
                          />
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                  {renderPagination()}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="kanban" className="mt-0">
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-semibold">
                      Gestão de Agendamentos - Semana de {format(weekDays[0], "dd/MM")} a {format(weekDays[6], "dd/MM")}
                    </CardTitle>
                    <Badge variant="secondary">
                      {kanbanAppointments.length} {kanbanAppointments.length === 1 ? 'agendamento' : 'agendamentos'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0">
                  <KanbanBoard
                    appointments={kanbanAppointments}
                    onStatusChange={handleKanbanStatusChange}
                    onEdit={handleEditAppointment}
                    onDelete={handleDeleteAppointment}
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </div>
        </div>
      </Tabs>

      <AppointmentModal
        isOpen={isAppointmentModalOpen}
        onClose={() => {
          setIsAppointmentModalOpen(false);
          setEditingAppointment(null);
        }}
        onSubmit={handleSubmitAppointment}
        selectedDate={selectedDate}
        appointmentToEdit={editingAppointment}
      />

      <StatusUpdateModal
        isOpen={!!statusUpdateAppointment}
        onClose={() => setStatusUpdateAppointment(null)}
        appointment={statusUpdateAppointment}
        onUpdateStatus={handleUpdateStatus}
      />
    </div>
  );
};

export default Schedule;
