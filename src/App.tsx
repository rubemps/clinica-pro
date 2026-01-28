import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AuthProvider } from "@/contexts/AuthContext";
import { EstablishmentProvider } from "@/contexts/EstablishmentContext";
import { CustomizationProvider } from "@/contexts/CustomizationContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProtectedRoute from "@/components/ProtectedRoute";
import ClinicLayout from "./components/ClinicLayout";
import Dashboard from "./pages/Dashboard";
import Patients from "./pages/Patients";
import Schedule from "./pages/Schedule";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import MedicalRecords from "./pages/MedicalRecords";
import Prescriptions from "./pages/Prescriptions";
import UserManagement from "./pages/UserManagement";
import ScheduleManagement from "./pages/ScheduleManagement";
import ServiceManagement from "./pages/ServiceManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <EstablishmentProvider>
            <CustomizationProvider>
              <SidebarProvider>
                <HashRouter>
                  <div className="min-h-screen flex w-full">
                    <ProtectedRoute>
                      <ClinicLayout>
                        <Routes>
                          <Route path="/" element={<Dashboard />} />
                          <Route path="/pacientes" element={<Patients />} />
                          <Route
                            path="/prontuarios"
                            element={
                              <ProtectedRoute requiredPermission="medicalRecords">
                                <MedicalRecords />
                              </ProtectedRoute>
                            }
                          />
                          <Route path="/agenda" element={<Schedule />} />
                          <Route
                            path="/relatorios"
                            element={
                              <ProtectedRoute requiredPermission="reports">
                                <Reports />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/receituario"
                            element={
                              <ProtectedRoute requiredPermission="medicalRecords">
                                <Prescriptions />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/gestao/atendentes"
                            element={
                              <ProtectedRoute requiredPermission="userManagement">
                                <UserManagement />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/gestao/horarios"
                            element={
                              <ProtectedRoute requiredPermission="settings">
                                <ScheduleManagement />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/gestao/servicos"
                            element={
                              <ProtectedRoute requiredPermission="settings">
                                <ServiceManagement />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/configuracoes"
                            element={
                              <ProtectedRoute requiredPermission="settings">
                                <Settings />
                              </ProtectedRoute>
                            }
                          />
                          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                          <Route path="*" element={<NotFound />} />
                        </Routes>
                      </ClinicLayout>
                    </ProtectedRoute>
                  </div>
                </HashRouter>
              </SidebarProvider>
            </CustomizationProvider>
          </EstablishmentProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
