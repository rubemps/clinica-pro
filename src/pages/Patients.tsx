import { useState, useMemo } from "react";
import { Search, Phone, Mail, Calendar, FileText, Pill } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from "@/components/ui/pagination";
import AddPatientModal from "@/components/AddPatientModal";
import PatientFilters, { FilterState } from "@/components/PatientFilters";
import PatientActions from "@/components/PatientActions";
import StatusToggleModal from "@/components/StatusToggleModal";
import { ViewRecordModal } from "@/components/ViewRecordModal";
import { ViewPrescriptionModal } from "@/components/prescriptions/ViewPrescriptionModal";
import { usePatients } from "@/hooks/usePatients";
import { useMedicalRecords, MedicalRecord } from "@/hooks/useMedicalRecords";
import { usePrescriptions } from "@/hooks/usePrescriptions";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, differenceInYears } from "date-fns";

interface PatientUI {
  id: string;
  name: string;
  email: string;
  phone: string;
  age: number;
  gender: string;
  lastConsultation: string;
  sessions: number;
  status: string;
  avatar: string;
}

const Patients = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { patients: supabasePatients, isLoading, addPatient, updatePatient, deletePatient } = usePatients();
  const { medicalRecords } = useMedicalRecords();
  const { prescriptions } = usePrescriptions();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [editingPatient, setEditingPatient] = useState<any>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [statusModalPatient, setStatusModalPatient] = useState<PatientUI | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  
  // Medical record modal state
  const [selectedRecord, setSelectedRecord] = useState<{
    id: string;
    patientName: string;
    patientId: string;
    lastUpdate: string;
    diagnosis: string;
    sessions: number;
    status: string;
    notes: string;
    nextAppointment: string;
  } | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  
  // Prescription modal state
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  
  const [filters, setFilters] = useState<FilterState>({
    status: "all",
    gender: "all",
    ageRange: { min: "", max: "" },
    sessionsRange: { min: "", max: "" },
    lastConsultationRange: { start: "", end: "" },
    sortBy: "none",
    sortOrder: "asc"
  });

  // Transform Supabase patients to UI format
  const patients: PatientUI[] = useMemo(() => {
    return supabasePatients.map(p => {
      const age = p.birth_date ? differenceInYears(new Date(), parseISO(p.birth_date)) : 0;
      const initials = p.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
      
      return {
        id: p.id,
        name: p.name,
        email: p.email || '',
        phone: p.phone || '',
        age,
        gender: p.gender || 'Não informado',
        lastConsultation: p.updated_at,
        sessions: 0, // This would need to be calculated from appointments
        status: p.status === 'active' ? 'Ativo' : p.status === 'inactive' ? 'Inativo' : 'Pendente',
        avatar: initials
      };
    });
  }, [supabasePatients]);

  const handleAddPatient = async (newPatient: any) => {
    try {
      await addPatient({
        name: newPatient.name,
        email: newPatient.email || null,
        phone: newPatient.phone || null,
        cpf: newPatient.cpf || null,
        rg: newPatient.rg || null,
        birth_date: newPatient.birthDate || null,
        gender: newPatient.gender === 'Não informado' ? null : newPatient.gender || null,
        profession: newPatient.profession || null,
        marital_status: newPatient.maritalStatus || null,
        status: 'active',
        notes: newPatient.notes || null,
        photo_url: newPatient.photo || null,
        document_url: newPatient.document || null,
        address_cep: newPatient.address?.zipCode || null,
        address_street: newPatient.address?.street || null,
        address_number: newPatient.address?.number || null,
        address_complement: newPatient.address?.complement || null,
        address_neighborhood: newPatient.address?.neighborhood || null,
        address_city: newPatient.address?.city || null,
        address_state: newPatient.address?.state || null
      });
    } catch (error) {
      console.error('Error adding patient:', error);
    }
  };

  const handleEditPatient = (patient: PatientUI) => {
    // Find the full patient data from Supabase
    const fullPatient = supabasePatients.find(p => p.id === patient.id);
    if (fullPatient) {
      // Transform to modal format with all fields
      const editPatientData = {
        id: fullPatient.id,
        name: fullPatient.name,
        email: fullPatient.email || '',
        phone: fullPatient.phone || '',
        cpf: fullPatient.cpf || '',
        rg: fullPatient.rg || '',
        birthDate: fullPatient.birth_date || '',
        gender: fullPatient.gender || 'Não informado',
        profession: fullPatient.profession || '',
        maritalStatus: fullPatient.marital_status || '',
        status: fullPatient.status === 'active' ? 'Ativo' : fullPatient.status === 'inactive' ? 'Inativo' : 'Pendente',
        address: {
          street: fullPatient.address_street || '',
          number: fullPatient.address_number || '',
          complement: fullPatient.address_complement || '',
          neighborhood: fullPatient.address_neighborhood || '',
          city: fullPatient.address_city || '',
          state: fullPatient.address_state || '',
          zipCode: fullPatient.address_cep || ''
        },
        notes: fullPatient.notes || '',
        document: fullPatient.document_url || null,
        documentName: fullPatient.document_url ? 'Documento existente' : '',
        photo: fullPatient.photo_url || null,
        photoName: fullPatient.photo_url ? 'Foto existente' : ''
      };
      setEditingPatient(editPatientData);
      setIsEditModalOpen(true);
    }
  };

  const handleUpdatePatient = async (updatedPatient: any) => {
    try {
      const statusMap: Record<string, 'active' | 'inactive' | 'pending'> = {
        'Ativo': 'active',
        'Inativo': 'inactive',
        'Pendente': 'pending'
      };
      
      await updatePatient(updatedPatient.id, {
        name: updatedPatient.name,
        email: updatedPatient.email || null,
        phone: updatedPatient.phone || null,
        cpf: updatedPatient.cpf || null,
        rg: updatedPatient.rg || null,
        birth_date: updatedPatient.birthDate || null,
        gender: updatedPatient.gender === 'Não informado' ? null : updatedPatient.gender || null,
        profession: updatedPatient.profession || null,
        marital_status: updatedPatient.maritalStatus || null,
        notes: updatedPatient.notes || null,
        photo_url: updatedPatient.photo || null,
        document_url: updatedPatient.document || null,
        address_cep: updatedPatient.address?.zipCode || null,
        address_street: updatedPatient.address?.street || null,
        address_number: updatedPatient.address?.number || null,
        address_complement: updatedPatient.address?.complement || null,
        address_neighborhood: updatedPatient.address?.neighborhood || null,
        address_city: updatedPatient.address?.city || null,
        address_state: updatedPatient.address?.state || null,
        status: statusMap[updatedPatient.status] || 'active'
      });
      setEditingPatient(null);
      setIsEditModalOpen(false);
    } catch (error) {
      console.error('Error updating patient:', error);
    }
  };

  const handleDeletePatient = async (patientId: string) => {
    try {
      await deletePatient(patientId);
    } catch (error) {
      console.error('Error deleting patient:', error);
    }
  };

  const handleScheduleAppointment = (patient: PatientUI) => {
    navigate('/agenda');
  };

  const handleViewMedicalRecord = (patientId: string) => {
    // Find medical record for this patient
    const record = medicalRecords.find(r => r.patient_id === patientId);
    
    if (record) {
      const mapStatusToDisplay = (status: MedicalRecord['status']) => {
        switch (status) {
          case 'starting': return 'Iniciando';
          case 'in_treatment': return 'Em Tratamento';
          case 'completed': return 'Concluído';
          case 'paused': return 'Pausado';
          default: return status;
        }
      };
      
      const formatRecordDate = (dateString: string | null) => {
        if (!dateString) return 'A definir';
        try {
          return format(parseISO(dateString), 'dd/MM/yyyy');
        } catch {
          return dateString;
        }
      };
      
      setSelectedRecord({
        id: record.id,
        patientName: record.patient?.name || 'Paciente',
        patientId: record.patient_id,
        lastUpdate: formatRecordDate(record.updated_at),
        diagnosis: record.diagnosis,
        sessions: record.sessions,
        status: mapStatusToDisplay(record.status),
        notes: record.notes || '',
        nextAppointment: formatRecordDate(record.next_appointment)
      });
      setIsRecordModalOpen(true);
    } else {
      toast({
        title: "Prontuário não encontrado",
        description: "Este paciente ainda não possui prontuário. Deseja criar um?",
        variant: "destructive"
      });
      navigate('/prontuarios');
    }
  };

  const handleViewPrescription = (patientId: string) => {
    // Find prescription for this patient
    const prescription = prescriptions.find(p => p.patient_id === patientId);
    
    if (prescription) {
      setSelectedPrescription(prescription);
      setIsPrescriptionModalOpen(true);
    } else {
      const patientName = supabasePatients.find(p => p.id === patientId)?.name || 'Paciente';
      toast({
        title: "Receituário não encontrado",
        description: `${patientName} ainda não possui receita médica.`,
        variant: "destructive"
      });
    }
  };

  const handleStatusChange = async (patientId: string, newStatus: string) => {
    try {
      const statusMap: Record<string, 'active' | 'inactive' | 'pending'> = {
        'Ativo': 'active',
        'Inativo': 'inactive',
        'Pendente': 'pending'
      };
      await updatePatient(patientId, { status: statusMap[newStatus] || 'active' });
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleStatusClick = (patient: PatientUI) => {
    setStatusModalPatient(patient);
    setIsStatusModalOpen(true);
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.status && filters.status !== "all") count++;
    if (filters.gender && filters.gender !== "all") count++;
    if (filters.ageRange.min || filters.ageRange.max) count++;
    if (filters.sessionsRange.min || filters.sessionsRange.max) count++;
    if (filters.lastConsultationRange.start || filters.lastConsultationRange.end) count++;
    if (filters.sortBy && filters.sortBy !== "none") count++;
    return count;
  };

  const formatDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), 'dd/MM/yyyy');
    } catch {
      return dateString;
    }
  };

  const filteredAndSortedPatients = useMemo(() => {
    let result = patients.filter(patient => {
      const matchesSearch = patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           patient.email.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = filters.status === "all" || patient.status === filters.status;
      const matchesGender = filters.gender === "all" || patient.gender === filters.gender;
      const matchesAge = (!filters.ageRange.min || patient.age >= parseInt(filters.ageRange.min)) &&
                        (!filters.ageRange.max || patient.age <= parseInt(filters.ageRange.max));
      const matchesSessions = (!filters.sessionsRange.min || patient.sessions >= parseInt(filters.sessionsRange.min)) &&
                             (!filters.sessionsRange.max || patient.sessions <= parseInt(filters.sessionsRange.max));
      
      return matchesSearch && matchesStatus && matchesGender && matchesAge && matchesSessions;
    });

    if (filters.sortBy && filters.sortBy !== "none") {
      result.sort((a, b) => {
        let aValue: any, bValue: any;
        
        switch (filters.sortBy) {
          case 'name':
            aValue = a.name.toLowerCase();
            bValue = b.name.toLowerCase();
            break;
          case 'age':
            aValue = a.age;
            bValue = b.age;
            break;
          case 'sessions':
            aValue = a.sessions;
            bValue = b.sessions;
            break;
          case 'lastConsultation':
            aValue = new Date(a.lastConsultation);
            bValue = new Date(b.lastConsultation);
            break;
          default:
            return 0;
        }
        
        if (aValue < bValue) return filters.sortOrder === 'asc' ? -1 : 1;
        if (aValue > bValue) return filters.sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [patients, searchTerm, filters]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.ceil(filteredAndSortedPatients.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedPatients = filteredAndSortedPatients.slice(startIndex, endIndex);

  const handleFiltersChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    return (
      <Pagination className="mt-6">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious 
              onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
              className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
          
          {startPage > 1 && (
            <>
              <PaginationItem>
                <PaginationLink onClick={() => handlePageChange(1)} className="cursor-pointer">
                  1
                </PaginationLink>
              </PaginationItem>
              {startPage > 2 && (
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
              )}
            </>
          )}
          
          {Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i).map((page) => (
            <PaginationItem key={page}>
              <PaginationLink
                onClick={() => handlePageChange(page)}
                isActive={currentPage === page}
                className="cursor-pointer"
              >
                {page}
              </PaginationLink>
            </PaginationItem>
          ))}
          
          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && (
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
              )}
              <PaginationItem>
                <PaginationLink onClick={() => handlePageChange(totalPages)} className="cursor-pointer">
                  {totalPages}
                </PaginationLink>
              </PaginationItem>
            </>
          )}
          
          <PaginationItem>
            <PaginationNext 
              onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
              className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    );
  };

  const getStatusBadge = (status: string, patient: PatientUI) => {
    const badgeClass = status === 'Ativo' 
      ? "bg-green-100 text-green-700 hover:bg-green-200 cursor-pointer transition-colors" 
      : status === 'Inativo'
      ? "bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer transition-colors"
      : "bg-red-100 text-red-700 hover:bg-red-200 cursor-pointer transition-colors";
    
    return (
      <Badge 
        className={badgeClass}
        onClick={() => handleStatusClick(patient)}
      >
        {status}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="flex gap-4">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-24" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground">Gestão de Pacientes</h1>
          <p className="text-sm md:text-base text-muted-foreground">Gerencie seus pacientes e acompanhe o progresso dos tratamentos.</p>
        </div>
        <div className="shrink-0">
          <AddPatientModal onAddPatient={handleAddPatient} />
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar pacientes por nome ou email..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="shrink-0">
          <PatientFilters 
            onFiltersChange={handleFiltersChange}
            activeFiltersCount={getActiveFiltersCount()}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card className="p-3 md:p-4">
          <div className="text-center">
            <p className="text-lg md:text-2xl font-bold text-blue-600">{patients.length}</p>
            <p className="text-xs md:text-sm text-muted-foreground">Total de Pacientes</p>
          </div>
        </Card>
        <Card className="p-3 md:p-4">
          <div className="text-center">
            <p className="text-lg md:text-2xl font-bold text-green-600">{patients.filter(p => p.status === 'Ativo').length}</p>
            <p className="text-xs md:text-sm text-muted-foreground">Pacientes Ativos</p>
          </div>
        </Card>
        <Card className="p-3 md:p-4">
          <div className="text-center">
            <p className="text-lg md:text-2xl font-bold text-orange-600">
              {patients.length > 0 ? Math.round(patients.reduce((acc, p) => acc + p.sessions, 0) / patients.length) : 0}
            </p>
            <p className="text-xs md:text-sm text-muted-foreground">Média de Sessões</p>
          </div>
        </Card>
        <Card className="p-3 md:p-4">
          <div className="text-center">
            <p className="text-lg md:text-2xl font-bold text-purple-600">{filteredAndSortedPatients.length}</p>
            <p className="text-xs md:text-sm text-muted-foreground">Resultados Filtrados</p>
          </div>
        </Card>
      </div>

      {/* Table View */}
      <Card className="mt-4 md:mt-6">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead className="hidden md:table-cell">Email</TableHead>
                  <TableHead className="hidden lg:table-cell">Telefone</TableHead>
                  <TableHead className="hidden lg:table-cell">Idade</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedPatients.map((patient) => (
                  <TableRow key={patient.id}>
                    <TableCell>
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <span className="text-xs font-semibold text-blue-600">{patient.avatar}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{patient.name}</TableCell>
                    <TableCell className="text-muted-foreground hidden md:table-cell">{patient.email || '-'}</TableCell>
                    <TableCell className="text-muted-foreground hidden lg:table-cell">{patient.phone || '-'}</TableCell>
                    <TableCell className="text-muted-foreground hidden lg:table-cell">{patient.age} anos</TableCell>
                    <TableCell>{getStatusBadge(patient.status, patient)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1 md:gap-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          className="text-xs md:text-sm"
                          onClick={() => handleScheduleAppointment(patient)}
                        >
                          <Calendar className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          className="text-xs md:text-sm"
                          onClick={() => handleViewMedicalRecord(patient.id)}
                        >
                          <FileText className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          className="text-xs md:text-sm"
                          onClick={() => handleViewPrescription(patient.id)}
                        >
                          <Pill className="w-4 h-4" />
                        </Button>
                        <PatientActions 
                          patient={patient}
                          fullPatient={supabasePatients.find(p => p.id === patient.id)}
                          onEdit={handleEditPatient}
                          onDelete={() => handleDeletePatient(patient.id)}
                          onViewRecord={handleViewMedicalRecord}
                          onViewPrescription={handleViewPrescription}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      {renderPagination()}

      {/* Empty State */}
      {filteredAndSortedPatients.length === 0 && (
        <div className="text-center py-8 md:py-12">
          <div className="w-12 h-12 md:w-16 md:h-16 mx-auto bg-muted rounded-full flex items-center justify-center mb-4">
            <Search className="w-6 h-6 md:w-8 md:h-8 text-muted-foreground" />
          </div>
          <h3 className="text-base md:text-lg font-medium text-foreground mb-2">Nenhum paciente encontrado</h3>
          <p className="text-sm md:text-base text-muted-foreground mb-4 px-4">
            {searchTerm || getActiveFiltersCount() > 0 
              ? "Tente ajustar os termos de busca ou filtros." 
              : "Adicione seu primeiro paciente para começar."
            }
          </p>
          <AddPatientModal onAddPatient={handleAddPatient} />
        </div>
      )}

      {/* Edit Patient Modal */}
      {isEditModalOpen && editingPatient && (
        <AddPatientModal 
          onAddPatient={handleUpdatePatient}
          editingPatient={editingPatient}
          open={isEditModalOpen}
          onOpenChange={setIsEditModalOpen}
        />
      )}

      {/* Status Toggle Modal */}
      {isStatusModalOpen && statusModalPatient && (
        <StatusToggleModal 
          patient={statusModalPatient}
          open={isStatusModalOpen}
          onOpenChange={setIsStatusModalOpen}
          onStatusChange={(id, status) => handleStatusChange(id.toString(), status)}
        />
      )}

      {/* View Medical Record Modal */}
      <ViewRecordModal
        record={selectedRecord}
        isOpen={isRecordModalOpen}
        onClose={() => {
          setIsRecordModalOpen(false);
          setSelectedRecord(null);
        }}
        onEdit={() => {
          setIsRecordModalOpen(false);
          navigate('/prontuarios');
        }}
      />

      {/* View Prescription Modal */}
      <ViewPrescriptionModal
        prescription={selectedPrescription}
        open={isPrescriptionModalOpen}
        onOpenChange={(open) => {
          setIsPrescriptionModalOpen(open);
          if (!open) setSelectedPrescription(null);
        }}
      />
    </div>
  );
};

export default Patients;
