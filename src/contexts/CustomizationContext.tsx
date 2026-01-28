import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface CustomizationData {
  id: string | null;
  appName: string;
  appSubtitle: string;
  logoUrl: string;
  primaryColor: string;
  sidebarStyle: string;
}

interface CustomizationContextType {
  customizationData: CustomizationData;
  isLoading: boolean;
  refreshCustomization: () => Promise<void>;
}

const defaultData: CustomizationData = {
  id: null,
  appName: 'Clinica Pro - Gestão Profissional',
  appSubtitle: 'Sistema de Gestão Médica',
  logoUrl: '',
  primaryColor: '#3B82F6',
  sidebarStyle: 'default',
};

const CustomizationContext = createContext<CustomizationContextType | null>(null);

export const useCustomizationContext = () => {
  const context = useContext(CustomizationContext);
  if (!context) {
    throw new Error('useCustomizationContext must be used within a CustomizationProvider');
  }
  return context;
};

export const CustomizationProvider = ({ children }: { children: React.ReactNode }) => {
  const [customizationData, setCustomizationData] = useState<CustomizationData>(defaultData);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCustomization = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('customization')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Error fetching customization:', error);
        return;
      }

      if (data) {
        setCustomizationData({
          id: data.id,
          appName: data.app_name || defaultData.appName,
          appSubtitle: data.app_subtitle || defaultData.appSubtitle,
          logoUrl: data.logo_url || '',
          primaryColor: data.primary_color || defaultData.primaryColor,
          sidebarStyle: data.sidebar_style || defaultData.sidebarStyle,
        });
      }
    } catch (err) {
      console.error('Error in fetchCustomization:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomization();
  }, [fetchCustomization]);

  useEffect(() => {
    if (customizationData.primaryColor) {
      document.documentElement.style.setProperty('--primary-hex', customizationData.primaryColor);

      // Se quiser converter para HSL para compatibilidade total com shadcn:
      const hex = customizationData.primaryColor.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      let h = 0, s, l = (max + min) / 2;
      if (max === min) { h = s = 0; } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
      }
      const hDeg = Math.round(h * 360);
      const sPct = Math.round(s * 100);
      const lPct = Math.round(l * 100);
      document.documentElement.style.setProperty('--primary', `${hDeg} ${sPct}% ${lPct}%`);
    }
  }, [customizationData.primaryColor]);

  const refreshCustomization = async () => {
    setIsLoading(true);
    await fetchCustomization();
  };

  return (
    <CustomizationContext.Provider value={{ customizationData, isLoading, refreshCustomization }}>
      {children}
    </CustomizationContext.Provider>
  );
};
