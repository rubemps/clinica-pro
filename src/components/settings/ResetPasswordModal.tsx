import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Key, Loader2, Copy, Check, Eye, EyeOff } from 'lucide-react';

interface ResetPasswordModalProps {
  user: {
    id: string;
    user_id: string;
    name: string;
    email: string;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ResetPasswordModal = ({ user, open, onOpenChange }: ResetPasswordModalProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualPassword, setManualPassword] = useState('');
  const [showManualPassword, setShowManualPassword] = useState(false);
  const [useManualPassword, setUseManualPassword] = useState(false);

  const resetState = () => {
    setNewPassword(null);
    setCopied(false);
    setManualPassword('');
    setShowManualPassword(false);
    setUseManualPassword(false);
  };

  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };

  const handleResetPassword = async () => {
    if (!user) return;

    const passwordToSet = useManualPassword ? manualPassword : undefined;

    if (useManualPassword && (!manualPassword || manualPassword.length < 6)) {
      toast({
        title: "Senha inválida",
        description: "A senha deve ter pelo menos 6 caracteres.",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsSubmitting(true);
      
      const { data, error } = await supabase.functions.invoke('reset-user-password', {
        body: {
          userId: user.user_id,
          newPassword: passwordToSet
        }
      });

      if (error) {
        let errorMessage = 'Erro ao resetar senha';
        if (error.context?.body) {
          try {
            const errorBody = JSON.parse(error.context.body);
            if (errorBody.error) {
              errorMessage = errorBody.error;
            }
          } catch {
            // Use default message
          }
        }
        throw new Error(errorMessage);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.newPassword) {
        setNewPassword(data.newPassword);
      } else if (useManualPassword) {
        toast({
          title: "Senha atualizada",
          description: `A senha de ${user.name} foi alterada com sucesso.`,
        });
        handleClose();
      }

    } catch (error: any) {
      toast({
        title: "Erro ao resetar senha",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyPassword = async () => {
    if (newPassword) {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      toast({
        title: "Copiado!",
        description: "Nova senha copiada para a área de transferência.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) handleClose();
      else onOpenChange(true);
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="w-5 h-5" />
            Resetar Senha
          </DialogTitle>
        </DialogHeader>

        {newPassword ? (
          <div className="space-y-4">
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-medium text-green-900 mb-2">Senha resetada com sucesso!</h4>
              <p className="text-sm text-green-800 mb-3">
                A nova senha de <strong>{user.name}</strong> é:
              </p>
              <div className="flex items-center gap-2">
                <Input 
                  value={newPassword} 
                  readOnly 
                  className="font-mono text-sm bg-white"
                />
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={handleCopyPassword}
                >
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                <strong>Importante:</strong> Esta senha só será exibida uma vez. Certifique-se de copiá-la ou anotá-la.
              </p>
            </div>
            <Button onClick={handleClose} className="w-full">
              Fechar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-sm">
                <strong>Usuário:</strong> {user.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {user.email}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  id="autoPassword"
                  name="passwordType"
                  checked={!useManualPassword}
                  onChange={() => setUseManualPassword(false)}
                  className="w-4 h-4"
                />
                <Label htmlFor="autoPassword" className="cursor-pointer">
                  Gerar senha automaticamente
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  id="manualPassword"
                  name="passwordType"
                  checked={useManualPassword}
                  onChange={() => setUseManualPassword(true)}
                  className="w-4 h-4"
                />
                <Label htmlFor="manualPassword" className="cursor-pointer">
                  Definir senha manualmente
                </Label>
              </div>

              {useManualPassword && (
                <div className="space-y-2 pl-6">
                  <Label htmlFor="newPassword">Nova senha</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showManualPassword ? 'text' : 'password'}
                      value={manualPassword}
                      onChange={(e) => setManualPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowManualPassword(!showManualPassword)}
                    >
                      {showManualPassword ? (
                        <EyeOff className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <Eye className="w-4 h-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                <strong>Atenção:</strong> O usuário precisará usar a nova senha para fazer login.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancelar
              </Button>
              <Button 
                onClick={handleResetPassword} 
                disabled={isSubmitting}
                className="clinic-gradient text-white"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Resetando...
                  </>
                ) : (
                  <>
                    <Key className="w-4 h-4 mr-2" />
                    Resetar Senha
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
