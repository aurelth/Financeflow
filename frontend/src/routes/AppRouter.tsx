import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AuthLayout          from '@/components/layout/AuthLayout'
import AppLayout           from '@/components/layout/AppLayout'
import PrivateRoute        from './PrivateRoute'
import PublicRoute         from './PublicRoute'
import AdminRoute          from './AdminRoute'
import LoginPage           from '@/features/auth/pages/LoginPage'
import RegisterPage        from '@/features/auth/pages/RegisterPage'
import ForgotPasswordPage  from '@/features/auth/pages/ForgotPasswordPage'
import ResetPasswordPage   from '@/features/auth/pages/ResetPasswordPage'
import CategoriesPage      from '@/features/categories/pages/CategoriesPage'
import TransactionsPage    from '@/features/transactions/pages/TransactionsPage'
import BudgetsPage         from '@/features/budgets/pages/BudgetsPage'
import CalendarPage        from '@/features/calendar/pages/CalendarPage'
import DashboardPage       from '@/features/dashboard/pages/DashboardPage'
import ComparisonPage      from '@/features/dashboard/pages/ComparisonPage'
import ExportsPage         from '@/features/reports/pages/ExportsPage'
import ProfilePage         from '@/features/auth/pages/ProfilePage'
import SettingsPage        from '@/features/settings/pages/SettingsPage'
import AdminDashboardPage  from '@/features/admin/pages/AdminDashboardPage'
import AdminUsersPage      from '@/features/admin/pages/AdminUsersPage'
import AdminCategoriesPage from '@/features/admin/pages/AdminCategoriesPage'
import ImportsPage from '@/features/imports/pages/ImportsPage'
import ImportsPreviewPage from '@/features/imports/pages/ImportsPreviewPage'
import ReportsPage from '@/features/reports/pages/ReportsPage'
import AssistantPage from '@/features/assistant/pages/AssistantPage'
import HealthScorePage from '@/features/healthscore/pages/HealthScorePage'
import GoalsPage from '@/features/goals/pages/GoalsPage'
import AccountsPage from '@/features/accounts/pages/AccountsPage'
import TwoFactorSetupPage from '@/features/twofactor/pages/TwoFactorSetupPage'

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Rotas públicas */}
        <Route element={<PublicRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login"           element={<LoginPage />} />
            <Route path="/register"        element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password"  element={<ResetPasswordPage />} />
          </Route>
        </Route>

        {/* Rotas privadas */}
        <Route element={<PrivateRoute />}>
          {/* Configuração obrigatória do 2FA (Admin sem 2FA): fora do layout do app */}
          <Route element={<AuthLayout />}>
            <Route path="/two-factor-setup" element={<TwoFactorSetupPage />} />
          </Route>

          <Route element={<AppLayout />}>
            <Route path="/dashboard"            element={<DashboardPage />} />
            <Route path="/transactions"         element={<TransactionsPage />} />
            <Route path="/calendar"             element={<CalendarPage />} />
            <Route path="/accounts"             element={<AccountsPage />} />
            <Route path="/categories"           element={<CategoriesPage />} />
            <Route path="/budgets"              element={<BudgetsPage />} />
            <Route path="/comparison"           element={<ComparisonPage />} />
            <Route path="/reports"              element={<ReportsPage />} />
            <Route path="/exports"              element={<ExportsPage />} />
            <Route path="/imports"              element={<ImportsPage />} />
            <Route path="/imports/:id/preview"  element={<ImportsPreviewPage key={window.location.pathname} />} />
            <Route path="/profile"              element={<ProfilePage />} />
            <Route path="/settings"             element={<SettingsPage />} />
            <Route path="/assistant"            element={<AssistantPage />} />
            <Route path="/health-score"         element={<HealthScorePage />} />
            <Route path="/goals"                element={<GoalsPage />} />

            {/* Rotas Admin dentro do AppLayout */}
            <Route element={<AdminRoute />}>
              <Route path="/admin"            element={<AdminDashboardPage />} />
              <Route path="/admin/users"      element={<AdminUsersPage />} />
              <Route path="/admin/categories" element={<AdminCategoriesPage />} />
            </Route>
          </Route>
        </Route>

        {/* Redirect padrão */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}