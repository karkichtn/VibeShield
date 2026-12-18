import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { AiGatewayPage } from './pages/AiGatewayPage';
import { AppsReviewPage } from './pages/AppsReviewPage';
import { DashboardPage } from './pages/DashboardPage';
import { DataAccessPage } from './pages/DataAccessPage';
import { LandingPage } from './pages/LandingPage';
import { LiveAppPage } from './pages/LiveAppPage';
import { MonitorsPage } from './pages/MonitorsPage';
import { PoliciesPage } from './pages/PoliciesPage';
import { ScanHistoryPage } from './pages/ScanHistoryPage';
import { ScanResultsPage } from './pages/ScanResultsPage';
import { ShadowAiPage } from './pages/ShadowAiPage';
import { TeamAuditPage } from './pages/TeamAuditPage';
import { VaultPage } from './pages/VaultPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/apps" element={<AppsReviewPage />} />
          <Route path="/shadow-ai" element={<ShadowAiPage />} />
          <Route path="/vault" element={<VaultPage />} />
          <Route path="/ai-gateway" element={<AiGatewayPage />} />
          <Route path="/data-access" element={<DataAccessPage />} />
          <Route path="/monitors" element={<MonitorsPage />} />
          <Route path="/live/:slug" element={<LiveAppPage />} />
          <Route path="/team" element={<TeamAuditPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path="/history" element={<ScanHistoryPage />} />
          <Route path="/scans/:accessToken" element={<ScanResultsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
