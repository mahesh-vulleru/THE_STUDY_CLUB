import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { ProtectedRoute } from './ProtectedRoute';

import { HomePage } from '../pages/public/HomePage';
import { AboutPage } from '../pages/public/AboutPage';
import { SpacesPage } from '../pages/public/SpacesPage';
import { MembershipPage } from '../pages/public/MembershipPage';
import { EventsPage } from '../pages/public/EventsPage';
import { ContactPage } from '../pages/public/ContactPage';
import { PrivacyPolicyPage } from '../pages/public/PrivacyPolicyPage';
import { TermsPage } from '../pages/public/TermsPage';
import { NotFoundPage } from '../pages/public/NotFoundPage';

import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';

import { AdminDashboard } from '../pages/dashboards/AdminDashboard';
import { CafeOverviewDashboard } from '../pages/dashboards/CafeOverviewDashboard';
import { CafeCategoriesPage } from '../pages/dashboards/CafeCategoriesPage';
import { CafeMenuItemsPage } from '../pages/dashboards/CafeMenuItemsPage';
import { CafeIncomingOrdersPage } from '../pages/dashboards/CafeIncomingOrdersPage';
import { CafeInventoryPage } from '../pages/dashboards/CafeInventoryPage';
import { StudentDashboard } from '../pages/dashboards/StudentDashboard';
import { StudentMyOrdersPage } from '../pages/dashboards/StudentMyOrdersPage';
import { StudentCafeMenuPage } from '../pages/dashboards/StudentCafeMenuPage';
import { ManagerDashboard } from '../pages/dashboards/ManagerDashboard';
import { StaffDashboard } from '../pages/dashboards/StaffDashboard';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/spaces" element={<SpacesPage />} />
        <Route path="/membership" element={<MembershipPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Protected Role-Based Dashboards */}
      <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} />}>
        <Route path="/dashboard/admin" element={<AdminDashboard />} />
        <Route path="/dashboard/admin/managers" element={<ManagerDashboard />} />
        <Route path="/dashboard/admin/staff" element={<StaffDashboard />} />
        <Route path="/dashboard/admin/cafe" element={<CafeOverviewDashboard />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['MANAGER', 'ADMIN', 'SUPER_ADMIN']} />}>
        <Route path="/dashboard/manager" element={<ManagerDashboard />} />
        <Route path="/dashboard/manager/staff" element={<StaffDashboard />} />
        <Route path="/dashboard/manager/cafe" element={<CafeOverviewDashboard />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['STAFF', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']} />}>
        <Route path="/dashboard/staff" element={<StaffDashboard />} />
        <Route path="/dashboard/staff/deliveries" element={<CafeIncomingOrdersPage />} />
        <Route path="/dashboard/cafe" element={<CafeOverviewDashboard />} />
        <Route path="/dashboard/cafe/categories" element={<CafeCategoriesPage />} />
        <Route path="/dashboard/cafe/menu-items" element={<CafeMenuItemsPage />} />
        <Route path="/dashboard/cafe/orders" element={<CafeIncomingOrdersPage />} />
        <Route path="/dashboard/cafe/inventory" element={<CafeInventoryPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'STAFF', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']} />}>
        <Route path="/dashboard/student" element={<StudentDashboard />} />
        <Route path="/dashboard/student/orders" element={<StudentMyOrdersPage />} />
        <Route path="/dashboard/student/cafe" element={<StudentCafeMenuPage />} />
      </Route>
    </Routes>
  );
};
