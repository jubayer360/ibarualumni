import React, { useState, useEffect } from 'react';
import { analyticsService } from '../../services/analytics-service';
import { profileService } from '../../services/profile-service';
import { AnalyticsKPISummary } from './AnalyticsKPISummary';
import { WhereIBAWorksDonut } from './WhereIBAWorksDonut';
import { CareerRolesBubbleChart } from './CareerRolesBubbleChart';
import { GlobalFootprintWorldMap } from './GlobalFootprintWorldMap';
import { CareerLandscapeHeatmap } from './CareerLandscapeHeatmap';
import { CountryAlumniDirectoryView } from './CountryAlumniDirectoryView';

interface AnalyticsViewProps {
  onSelectCompany: (slug: string) => void;
  onNavigateToDirectory: (query?: string) => void;
  onSelectProfile?: (slug: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  onSelectCompany,
  onNavigateToDirectory,
  onSelectProfile
}) => {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    return profileService.subscribe(() => setTick(t => t + 1));
  }, []);

  const kpis = analyticsService.getKPIs();
  const donutSegments = analyticsService.getWhereIBAWorksSegments();
  const roleBubbles = analyticsService.getCareerRoleBubbles();
  const globalCountries = analyticsService.getGlobalCountries();

  // If a country has been clicked on the world map, render the Country Alumni Directory drill-down
  if (selectedCountry) {
    return (
      <CountryAlumniDirectoryView
        countryName={selectedCountry}
        onBack={() => setSelectedCountry(null)}
        onSelectProfile={(slug) => {
          if (onSelectProfile) onSelectProfile(slug);
        }}
        onSelectCompany={onSelectCompany}
      />
    );
  }

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      {/* 1. Analytics Header */}
      <div className="mb-6">
        <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#38BDF8] uppercase mb-1.5 block">
          ANALYTICS
        </span>
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-2">
          Alumni Analytics
        </h1>
        <p className="text-base sm:text-lg text-slate-300 font-normal max-w-3xl leading-relaxed">
          Explore where IBA graduates work, what they do, and the global footprint of the IBA network.
        </p>
      </div>

      {/* 2. Four KPI Summary Cards */}
      <AnalyticsKPISummary kpis={kpis} />

      {/* 3. Row 1: Dual Visualizations (Where IBA works + Career roles) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-7">
        {/* Where IBA works (Interactive Donut) */}
        <WhereIBAWorksDonut
          segments={donutSegments}
          totalAlumni={kpis.totalAlumni}
          onSelectCompany={onSelectCompany}
          onNavigateToDirectory={(query) => onNavigateToDirectory(query)}
        />

        {/* Career roles (Interactive Bubble Chart) */}
        <CareerRolesBubbleChart
          bubbles={roleBubbles}
          onSelectRole={(role) => onNavigateToDirectory(role)}
          onNavigateToDirectory={() => onNavigateToDirectory()}
        />
      </div>

      {/* 4. Row 2: Global IBA Footprint (Interactive World Map) */}
      <GlobalFootprintWorldMap
        countries={globalCountries}
        onSelectCountry={(countryName) => setSelectedCountry(countryName)}
        onExploreAll={() => onNavigateToDirectory()}
      />

      {/* 5. Row 3: Career Landscape Across Batches (Full-width Heatmap) */}
      <CareerLandscapeHeatmap
        onSelectCell={(batch, industry) => {
          onNavigateToDirectory(`${batch} ${industry}`);
        }}
        onExploreAll={() => onNavigateToDirectory()}
      />
    </div>
  );
};
