import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Save, X, Loader2, Edit } from 'lucide-react';
import { CustomRole, UpdateCustomRoleData } from '@/types/customRole';
import { UserPermissions } from '@/types/user';

interface EditCustomRoleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: CustomRole | null;
  onUpdateRole: (roleId: string, data: UpdateCustomRoleData) => Promise<boolean>;
}

const PERMISSION_LABELS: Record<keyof UserPermissions, string> = {
  dashboard: 'Dashboard',
  patients: 'Pacientes',
  medicalRecords: 'Prontuários Médicos',
  schedule: 'Agenda',
  reports: 'Relatórios',
  settings: 'Configurações',
  userManagement: 'Gerenciamento de Atendentes',
  scheduleManagement: 'Gerenciamento de Horários',
  serviceManagement: 'Gerenciamento de Serviços',
};

export const EditCustomRoleModal = ({
  open,
  onOpenChange,
  role,
  onUpdateRole,
}: EditCustomRoleModalProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<UserPermissions>({
    dashboard: false,
    patients: false,
    medicalRecords: false,
    schedule: false,
    reports: false,
    settings: false,
    userManagement: false,
    scheduleManagement: false,
    serviceManagement: false,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (role && open) {
      setName(role.name);
      setDescription(role.description || '');
      setPermissions(role.permissions);
    }
  }, [role, open]);

  const handlePermissionChange = (permission: keyof UserPermissions, checked: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [permission]: checked,
    }));
  };

  const handleSubmit = async () => {
    if (!role || !name.trim()) return;

    setIsSaving(true);
    const success = await onUpdateRole(role.id, {
      name: name.trim(),
      description: description.trim() || undefined,
      permissions,
    });

    setIsSaving(false);

    if (success) {
      onOpenChange(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  if (!role) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="w-5 h-5" />
            Editar Função
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="edit-role-name">Nome da Função *</Label>
            <Input
              id="edit-role-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Recepcionista, Auxiliar..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-role-description">Descrição</Label>
            <Textarea
              id="edit-role-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva as responsabilidades desta função..."
              rows={2}
            />
          </div>

          <div className="space-y-4">
            <Label className="text-base font-medium">Permissões de Acesso</Label>
            <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
              {Object.entries(PERMISSION_LABELS).map(([permission, label]) => (
                <div key={permission} className="flex items-center space-x-3">
                  <Checkbox
                    id={`edit-${permission}`}
                    checked={permissions[permission as keyof UserPermissions] || false}
                    onCheckedChange={(checked) =>
                      handlePermissionChange(permission as keyof UserPermissions, checked as boolean)
                    }
                  />
                  <Label
                    htmlFor={`edit-${permission}`}
                    className="text-sm font-normal cursor-pointer flex-1"
                  >
                    {label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={handleClose} disabled={isSaving}>
              <X className="w-4 h-4 mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!name.trim() || isSaving}
              className="clinic-gradient text-white"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar Alterações
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
