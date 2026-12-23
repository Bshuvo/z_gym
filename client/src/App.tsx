// All URLs of the app. Guards (ProtectedRoute) wrap groups of pages by the roles allowed to open them.
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import { useAuth } from './hooks/useAuth';
import ProtectedRoute from './routes/ProtectedRoute';
import { homePathFor } from './utils/navigation';
import ActivityLogsPage from './pages/ActivityLogsPage';
import AlertsPage from './pages/AlertsPage';
import AttendancePage from './pages/AttendancePage';
import BookingsPage from './pages/BookingsPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import MemberDetailPage from './pages/MemberDetailPage';
import MemberFormPage from './pages/MemberFormPage';
import MembersPage from './pages/MembersPage';
import { NotFoundPage, UnauthorizedPage } from './pages/ErrorPages';
import NotificationsPage from './pages/NotificationsPage';
import PaymentsPage from './pages/PaymentsPage';
import PlansPage from './pages/PlansPage';
import ProfilePage from './pages/ProfilePage';
import ReceiptPage from './pages/ReceiptPage';
import StaffPage from './pages/StaffPage';
import TrainerDetailPage from './pages/TrainerDetailPage';
import TrainersPage from './pages/TrainersPage';
import WorkoutDetailPage from './pages/WorkoutDetailPage';
import WorkoutsPage from './pages/WorkoutsPage';

// "/" sends each role to its own starting page.
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePathFor(user) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomeRedirect />} />

          {/* any logged-in user */}
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="plans" element={<PlansPage />} />
          <Route path="trainers" element={<TrainersPage />} />
          <Route path="trainers/:id" element={<TrainerDetailPage />} />
          <Route path="members/:id" element={<MemberDetailPage />} /> {/* backend checks ownership */}
          <Route path="unauthorized" element={<UnauthorizedPage />} />

          <Route element={<ProtectedRoute roles={['ADMIN', 'RECEPTIONIST']} />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="members" element={<MembersPage />} />
            <Route path="members/new" element={<MemberFormPage />} />
            <Route path="members/:id/edit" element={<MemberFormPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN', 'RECEPTIONIST', 'MEMBER']} />}>
            <Route path="payments/:id/receipt" element={<ReceiptPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN', 'TRAINER', 'MEMBER']} />}>
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="workouts" element={<WorkoutsPage />} />
            <Route path="workouts/:id" element={<WorkoutDetailPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="staff" element={<StaffPage />} />
            <Route path="activity-logs" element={<ActivityLogsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
