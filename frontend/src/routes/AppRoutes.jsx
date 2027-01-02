import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';

// Layouts
import MainLayout from '../components/layout/MainLayout';
import PortalLayout from '../components/layout/PortalLayout';

// Route Guards
import ProtectedRoute from '../components/guards/ProtectedRoute';
import RoleRoute from '../components/guards/RoleRoute';
import { PageSkeleton } from '../components/common/Skeleton';

// Public & Auth Pages (#1 - #13, #20)
import HomePage from '../pages/public/HomePage';
import AboutPage from '../pages/public/AboutPage';
import PackagesPage from '../pages/public/PackagesPage';
import PackageDetailPage from '../pages/public/PackageDetailPage';
import EquipmentsPage from '../pages/public/EquipmentsPage';
import TrainersPage from '../pages/public/TrainersPage';
import TrainerDetailPage from '../pages/public/TrainerDetailPage';
import ProductsPage from '../pages/public/ProductsPage';
import ProductDetailPage from '../pages/public/ProductDetailPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import CartPage from '../pages/client/CartPage';
import EquipmentDetailPage from '../pages/public/EquipmentDetailPage';

// Client Portal Pages (#14 - #30)
const ClientDashboard = lazy(() => import('../pages/client/ClientDashboard'));
const ClientProfilePage = lazy(() => import('../pages/client/ClientProfilePage'));
const ClientTrainingPage = lazy(() => import('../pages/client/ClientTrainingPage'));
const ClientNutritionPage = lazy(() => import('../pages/client/ClientNutritionPage'));
const ClientAccountPage = lazy(() => import('../pages/client/ClientAccountPage'));
const MyPackagesPage = lazy(() => import('../pages/client/MyPackagesPage'));
const PackageCheckoutPage = lazy(() => import('../pages/client/PackageCheckoutPage'));
const BookPtPage = lazy(() => import('../pages/client/BookPtPage'));
const MyBookingsPage = lazy(() => import('../pages/client/MyBookingsPage'));
const MyOrdersPage = lazy(() => import('../pages/client/MyOrdersPage'));
const WorkoutPlanPage = lazy(() => import('../pages/client/WorkoutPlanPage'));
const NutritionPlanPage = lazy(() => import('../pages/client/NutritionPlanPage'));
const DiaryLogPage = lazy(() => import('../pages/client/DiaryLogPage'));
const ProgressTrackingPage = lazy(() => import('../pages/client/ProgressTrackingPage'));
const NotificationsPage = lazy(() => import('../pages/client/NotificationsPage'));
const PaymentHistoryPage = lazy(() => import('../pages/client/PaymentHistoryPage'));
const ChangePasswordPage = lazy(() => import('../pages/client/ChangePasswordPage'));
const MealLibraryPage = lazy(() => import('../pages/client/MealLibraryPage'));
const ClientConsultationPage = lazy(() => import('../pages/client/ClientConsultationPage'));

// Trainer Portal Pages (#31 - #39)
const TrainerDashboard = lazy(() => import('../pages/trainer/TrainerDashboard'));
const TrainerSchedulePage = lazy(() => import('../pages/trainer/TrainerSchedulePage'));
const TrainerClientsPage = lazy(() => import('../pages/trainer/TrainerClientsPage'));
const TrainerWorkoutBuilderPage = lazy(() => import('../pages/trainer/TrainerWorkoutBuilderPage'));
const TrainerNutritionPlanPage = lazy(() => import('../pages/trainer/TrainerNutritionPlanPage'));
const TrainerSessionManagePage = lazy(() => import('../pages/trainer/TrainerSessionManagePage'));
const TrainerProfileEditPage = lazy(() => import('../pages/trainer/TrainerProfileEditPage'));
const TrainerConsultationPage = lazy(() => import('../pages/trainer/TrainerConsultationPage'));

// Staff / Receptionist Portal Pages (#40 - #44)
const StaffDashboard = lazy(() => import('../pages/staff/StaffDashboard'));
const StaffBookingsPage = lazy(() => import('../pages/staff/StaffBookingsPage'));
const StaffCheckInPage = lazy(() => import('../pages/staff/StaffCheckInPage'));
const StaffPosPage = lazy(() => import('../pages/staff/StaffPosPage'));
const StaffMemberLookupPage = lazy(() => import('../pages/staff/StaffMemberLookupPage'));
const LeadsManagementPage = lazy(() => import('../pages/staff/LeadsManagementPage'));

// Admin Portal Pages (#45 - #54)
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminTrainersPage = lazy(() => import('../pages/admin/AdminTrainersPage'));
const AdminPackagesPage = lazy(() => import('../pages/admin/AdminPackagesPage'));
const AdminEnrollmentsPage = lazy(() => import('../pages/admin/AdminEnrollmentsPage'));
const AdminEquipmentsPage = lazy(() => import('../pages/admin/AdminEquipmentsPage'));
const AdminProductsPage = lazy(() => import('../pages/admin/AdminProductsPage'));
const AdminOrdersPage = lazy(() => import('../pages/admin/AdminOrdersPage'));
const AdminReportsPage = lazy(() => import('../pages/admin/AdminReportsPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminReconciliationPage = lazy(() => import('../pages/admin/AdminReconciliationPage'));
const AdminMealsPage = lazy(() => import('../pages/admin/AdminMealsPage'));
const AdminSampleMenusPage = lazy(() => import('../pages/admin/AdminSampleMenusPage'));

// Common System Pages (#55, #56)
import NotFoundPage from '../pages/common/NotFoundPage';
import AccessDeniedPage from '../pages/common/AccessDeniedPage';

export const AppRoutes = () => {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
    <Routes>
      {/* ============================================================== */}
      {/* 1. PUBLIC & AUTH LAYOUT (Navbar + Footer) - 13 Màn hình */}
      {/* ============================================================== */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/packages/:id" element={<PackageDetailPage />} />
        <Route path="/equipments" element={<EquipmentsPage />} />
        <Route path="/equipments/:id" element={<EquipmentDetailPage />} />
        <Route path="/trainers" element={<TrainersPage />} />
        <Route path="/trainers/:id" element={<TrainerDetailPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />

        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* System common */}
        <Route path="/403" element={<AccessDeniedPage />} />
        <Route path="/404" element={<NotFoundPage />} />
      </Route>

      {/* ============================================================== */}
      {/* 2. CLIENT / MEMBER PORTAL LAYOUT (User Dropdown Menu) */}
      {/* ============================================================== */}
      <Route
        path="/client"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['ROLE_CLIENT', 'ROLE_ADMIN']}>
              <PortalLayout />
            </RoleRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/client/dashboard" replace />} />
        <Route path="dashboard" element={<ClientDashboard />} />
        <Route path="profile" element={<ClientProfilePage />} />
        <Route path="training" element={<ClientTrainingPage />} />
        <Route path="nutrition" element={<ClientNutritionPage />} />
        <Route path="account" element={<ClientAccountPage />} />
        <Route path="my-packages" element={<TabRedirect to="/client/account" tab="packages" />} />
        <Route path="checkout" element={<PackageCheckoutPage />} />
        <Route path="book-pt" element={<TabRedirect to="/client/training"  tab="book-pt" />} />
        <Route path="my-bookings" element={<TabRedirect to="/client/training" tab="my-bookings" />} />
        <Route path="my-orders" element={<TabRedirect to="/client/account"  tab="orders" />} />
        <Route path="workout-plan" element={<WorkoutPlanPage />} />
        <Route path="nutrition-plan" element={<NutritionPlanPage />} />
        <Route path="meals" element={<TabRedirect to="/client/nutrition" tab="meals" />} />
        <Route path="consultation" element={<ClientConsultationPage />} />
        <Route path="consultations" element={<Navigate to="/client/consultation" replace />} />
        <Route path="diary" element={<TabRedirect to="/client/nutrition" tab="diary" />} />
        <Route path="progress" element={<TabRedirect to="/client/training"  tab="progress" />} />
        <Route path="payment-history" element={<TabRedirect to="/client/account"   tab="payments" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<ChangePasswordPage />} />
      </Route>

      {/* ============================================================== */}
      {/* 3. HUẤN LUYỆN VIÊN (PT / TRAINER) PORTAL LAYOUT - 9 Màn hình */}
      {/* ============================================================== */}
      <Route
        path="/trainer"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['ROLE_TRAINER', 'ROLE_ADMIN']}>
              <PortalLayout />
            </RoleRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/trainer/dashboard" replace />} />
        <Route path="dashboard" element={<TrainerDashboard />} />
        <Route path="schedule" element={<TrainerSchedulePage />} />
        <Route path="clients" element={<TrainerClientsPage />} />
        <Route path="workout-builder" element={<TrainerWorkoutBuilderPage />} />
        <Route path="nutrition-builder" element={<TrainerNutritionPlanPage />} />
        <Route path="consultations" element={<TrainerConsultationPage />} />
        <Route path="sessions" element={<TrainerSessionManagePage />} />
        <Route path="profile" element={<TrainerProfileEditPage />} />
      </Route>

      {/* ============================================================== */}
      {/* 4. NHÂN VIÊN LỄ TÂN (STAFF) PORTAL LAYOUT - 5 Màn hình */}
      {/* ============================================================== */}
      <Route
        path="/staff"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['ROLE_STAFF', 'ROLE_ADMIN']}>
              <PortalLayout />
            </RoleRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/staff/dashboard" replace />} />
        <Route path="dashboard" element={<StaffDashboard />} />
        <Route path="check-in" element={<StaffCheckInPage />} />
        <Route path="bookings" element={<StaffBookingsPage />} />
        <Route path="pos" element={<StaffPosPage />} />
        <Route path="lookup" element={<StaffMemberLookupPage />} />
      </Route>

      {/* ============================================================== */}
      {/* 5. QUẢN TRỊ VIÊN (ADMIN) PORTAL LAYOUT - 13 Màn hình */}
      {/* ============================================================== */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <RoleRoute allowedRoles={['ROLE_ADMIN']}>
              <PortalLayout />
            </RoleRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="trainers" element={<AdminTrainersPage />} />
        <Route path="packages" element={<AdminPackagesPage />} />
        <Route path="package-enrollments" element={<AdminEnrollmentsPage />} />
        <Route path="equipments" element={<AdminEquipmentsPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="reconciliation" element={<AdminReconciliationPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="meals" element={<AdminMealsPage />} />
        <Route path="sample-menus" element={<AdminSampleMenusPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      {/* Fallback 404 */}
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
    </Suspense>
  );
};

const TabRedirect =({to, tab}) =>{
  const {search} = useLocation();
  const params = new URLSearchParams(search);
  params.set('tab', tab);
  return <Navigate to ={`${to}?${params}`} replace />;


}

export default AppRoutes;