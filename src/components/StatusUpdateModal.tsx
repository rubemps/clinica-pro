import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Appointment } from "@/pages/Schedule";

interface StatusUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment | null;
  onUpdateStatus: (id: number | string, status: 'confirmed' | 'cancelled') => void;
}

export const StatusUpdateModal = ({ 
  isOpen, 
  onClose, 
  appointment, 
  onUpdateStatus 
}: StatusUpdateModalProps) => {
  if (!appointment) return null;

  const handleConfirm = () => {
    onUpdateStatus(appointment.id, 'confirmed');
    onClose();
  };

  const handleCancel = () => {
    onUpdateStatus(appointment.id, 'cancelled');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Alterar Status da Consulta</DialogTitle>
          <DialogDescription>
            Atualize o status da consulta para <strong>{appointment.patient}</strong>.
          </DialogDescription>
        </DialogHeader>
        
        <p className="text-sm text-muted-foreground">
          A consulta está marcada para <strong>{appointment.time}</strong>. Selecione uma das opções abaixo para continuar.
        </p>
        
        <div className="flex items-center gap-2 pt-4">
          <Button 
            type="button"
            variant="outline"
            onClick={onClose}
          >
            Manter Pendente
          </Button>
          <Button 
            type="button"
            onClick={handleCancel}
            variant="destructive"
          >
            Cancelar Consulta
          </Button>
          <Button 
            type="button"
            onClick={handleConfirm}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            Confirmar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
