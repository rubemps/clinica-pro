import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AddUserModal } from '@/components/AddUserModal';
import { EditUserModal } from '@/components/EditUserModal';
import { EditUserPermissionsModal } from '@/components/EditUserPermissionsModal';
import UserStatusToggleModal from '@/components/UserStatusToggleModal';
import { useSupabaseUsers, SupabaseUser } from '@/hooks/useSupabaseUsers';
import { Search, Users, UserPlus, Settings, Trash2, Phone, Mail, Edit, Loader2 } from 'lucide-react';
import { User } from '@/types/user';

// Transform Supabase user to local User type
const transformUser = (supabaseUser: SupabaseUser): User => ({
  id: supabaseUser.id,
  name: supabaseUser.name,
  email: supabaseUser.email,
  phone: supabaseUser.phone || '',
  position: supabaseUser.position || '',
  role: (supabaseUser.role as 'admin' | 'manager' | 'user') || 'user',
  createdAt: supabaseUser.created_at,
  lastLogin: supabaseUser.updated_at,
  isActive: supabaseUser.is_active,
  workDays: supabaseUser.work_days || [],
  avatar: supabaseUser.avatar_url || undefined,
});

const UserManagement = () => {
  const { users: supabaseUsers, isLoading, updateUser, toggleUserStatus, deleteUser, updateUserRole } = useSupabaseUsers();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);

  const users = supabaseUsers.map(transformUser);

  const filteredUsers = users.filter(user =>
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800 border-red-300';
      case 'manager':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'user':
        return 'bg-green-100 text-green-800 border-green-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Administrador';
      case 'manager':
        return 'Gerente';
      case 'user':
        return 'Usuário';
      default:
        return role;
    }
  };

  const handleEditClick = (user: User) => {
    setSelectedUser(user);
    setShowEditModal(true);
  };

  const handlePermissionsClick = (user: User) => {
    setSelectedUser(user);
    setShowPermissionsModal(true);
  };

  const handleStatusToggle = (user: User) => {
    setSelectedUser(user);
    setShowStatusModal(true);
  };

  const confirmStatusToggle = async () => {
    if (selectedUser) {
      await toggleUserStatus(selectedUser.id);
      setShowStatusModal(false);
      setSelectedUser(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (window.confirm('Tem certeza que deseja remover este usuário?')) {
      await deleteUser(userId);
    }
  };

  const handleUpdatePermissions = (userId: string, permissions: any) => {
    console.log('Update permissions:', userId, permissions);
    setShowPermissionsModal(false);
    setSelectedUser(null);
  };

  const weekDays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 p-2 md:p-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground">Atendentes</h1>
          <p className="text-sm text-muted-foreground">Gerencie os atendentes e suas informações no sistema</p>
        </div>
        <div className="shrink-0">
          <AddUserModal />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center">
              <Users className="w-6 h-6 md:w-8 md:h-8 text-blue-600 shrink-0" />
              <div className="ml-3 md:ml-4 min-w-0">
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">Total de Atendentes</p>
                <p className="text-lg md:text-2xl font-bold text-foreground">{users.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center">
              <UserPlus className="w-6 h-6 md:w-8 md:h-8 text-green-600 shrink-0" />
              <div className="ml-3 md:ml-4 min-w-0">
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">Atendentes Ativos</p>
                <p className="text-lg md:text-2xl font-bold text-foreground">
                  {users.filter(user => user.isActive).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center">
              <Settings className="w-6 h-6 md:w-8 md:h-8 text-purple-600 shrink-0" />
              <div className="ml-3 md:ml-4 min-w-0">
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">Administradores</p>
                <p className="text-lg md:text-2xl font-bold text-foreground">
                  {users.filter(user => user.role === 'admin').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center">
              <Users className="w-6 h-6 md:w-8 md:h-8 text-orange-600 shrink-0" />
              <div className="ml-3 md:ml-4 min-w-0">
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">Gerentes</p>
                <p className="text-lg md:text-2xl font-bold text-foreground">
                  {users.filter(user => user.role === 'manager').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-3 md:p-4">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Pesquisar por nome ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table - Desktop */}
      <Card className="hidden md:block">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Atendentes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Atendente</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead className="hidden lg:table-cell">Dias de Atendimento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold shrink-0">
                          {user.avatar ? (
                            <img 
                              src={user.avatar} 
                              alt={user.name} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            user.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">{user.name}</div>
                          <div className="text-sm">
                            <Badge className={getRoleBadgeColor(user.role)}>
                              {getRoleLabel(user.role)}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center text-sm text-muted-foreground">
                          <Phone className="w-4 h-4 mr-2 shrink-0" />
                          <span className="truncate">{user.phone || '(11) 9999-9999'}</span>
                        </div>
                        <div className="flex items-center text-sm text-muted-foreground">
                          <Mail className="w-4 h-4 mr-2 shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {weekDays.map((day) => {
                          const isAvailable = user.workDays?.includes(day) !== false;
                          return (
                            <Badge
                              key={day}
                              variant={isAvailable ? "default" : "secondary"}
                              className={`text-xs px-1.5 py-0.5 ${
                                isAvailable 
                                  ? 'bg-blue-100 text-blue-800 border-blue-300' 
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {day.slice(0, 3)}
                            </Badge>
                          );
                        })}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center">
                        <div className={`w-2 h-2 rounded-full mr-2 ${user.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                        <span className={`text-sm font-medium ${user.isActive ? 'text-green-700' : 'text-red-700'}`}>
                          {user.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditClick(user)}
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteUser(user.id)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Users Cards - Mobile */}
      <div className="md:hidden space-y-3">
        {filteredUsers.map((user) => (
          <Card key={user.id} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold shrink-0">
                    {user.avatar ? (
                      <img 
                        src={user.avatar} 
                        alt={user.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      user.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-foreground truncate">{user.name}</h3>
                    <Badge className={`${getRoleBadgeColor(user.role)} mt-1`}>
                      {getRoleLabel(user.role)}
                    </Badge>
                  </div>
                </div>
                <div className={`w-3 h-3 rounded-full shrink-0 ${user.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
              </div>

              <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>{user.phone || '(11) 9999-9999'}</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {weekDays.slice(0, 5).map((day) => {
                  const isAvailable = user.workDays?.includes(day) !== false;
                  return (
                    <Badge
                      key={day}
                      variant={isAvailable ? "default" : "secondary"}
                      className={`text-xs px-1.5 py-0.5 ${
                        isAvailable 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {day.slice(0, 3)}
                    </Badge>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEditClick(user)}
                  className="text-blue-600"
                >
                  <Edit className="w-4 h-4 mr-1" />
                  Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteUser(user.id)}
                  className="text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Modals - Always render but control visibility with open prop */}
      <EditUserModal
        user={selectedUser || { id: '', name: '', email: '', phone: '', position: '', role: 'user', createdAt: '', isActive: true, workDays: [] }}
        open={showEditModal && !!selectedUser}
        onOpenChange={(open) => {
          setShowEditModal(open);
          if (!open) setSelectedUser(null);
        }}
        onUpdateUser={updateUser}
        onUpdateUserRole={updateUserRole}
      />
      <EditUserPermissionsModal
        user={selectedUser || { id: '', name: '', email: '', phone: '', position: '', role: 'user', createdAt: '', isActive: true, workDays: [] }}
        open={showPermissionsModal && !!selectedUser}
        onOpenChange={(open) => {
          setShowPermissionsModal(open);
          if (!open) setSelectedUser(null);
        }}
        onUpdatePermissions={handleUpdatePermissions}
      />
      <UserStatusToggleModal
        user={selectedUser || { id: '', name: '', email: '', phone: '', position: '', role: 'user', createdAt: '', isActive: true, workDays: [] }}
        open={showStatusModal && !!selectedUser}
        onOpenChange={(open) => {
          setShowStatusModal(open);
          if (!open) setSelectedUser(null);
        }}
        onConfirm={confirmStatusToggle}
      />
    </div>
  );
};

export default UserManagement;
