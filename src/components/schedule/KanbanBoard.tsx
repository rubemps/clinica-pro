import { useMemo } from "react";
import { KanbanColumn, KanbanAppointment } from "./KanbanColumn";

interface KanbanBoardProps {
  appointments: KanbanAppointment[];
  onStatusChange: (appointmentId: number | string, newStatus: 'pending' | 'confirmed' | 'cancelled' | 'completed') => void;
  onEdit: (appointment: KanbanAppointment) => void;
  onDelete: (id: number | string) => void;
}

export const KanbanBoard = ({ 
  appointments, 
  onStatusChange, 
  onEdit, 
  onDelete 
}: KanbanBoardProps) => {
  const pendingAppointments = useMemo(() => 
    appointments
      .filter(apt => apt.status === 'pending')
      .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments]
  );

  const confirmedAppointments = useMemo(() => 
    appointments
      .filter(apt => apt.status === 'confirmed')
      .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments]
  );

  const completedAppointments = useMemo(() => 
    appointments
      .filter(apt => apt.status === 'completed')
      .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments]
  );

  const cancelledAppointments = useMemo(() => 
    appointments
      .filter(apt => apt.status === 'cancelled')
      .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments]
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 min-h-[400px] md:min-h-[500px]">
      <KanbanColumn
        title="Pendentes"
        status="pending"
        appointments={pendingAppointments}
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />
      <KanbanColumn
        title="Confirmados"
        status="confirmed"
        appointments={confirmedAppointments}
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />
      <KanbanColumn
        title="Finalizados"
        status="completed"
        appointments={completedAppointments}
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />
      <KanbanColumn
        title="Cancelados"
        status="cancelled"
        appointments={cancelledAppointments}
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
};

export default KanbanBoard;
