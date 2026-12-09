import { Navigate, Route, Routes } from 'react-router-dom';
import { NoSlashHashRouter } from './components/NoSlashHashRouter';
import { AuthProvider } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './pages/Home/HomePage';
import { ExplorePage } from './pages/Explore/ExplorePage';
import { FollowingPage } from './pages/Following/FollowingPage';
import { UploadPage } from './pages/Upload/UploadPage';
import { VideoDetailPage } from './pages/VideoDetail/VideoDetailPage';
import { SearchPage } from './pages/Search/SearchPage';
import { ProfilePage } from './pages/Profile/ProfilePage';
import { NotificationsPage } from './pages/Notifications/NotificationsPage';
import { MessagesPage } from './pages/Messages/MessagesPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { AdminPage } from './pages/Admin/AdminPage';
import { AuthPage } from './pages/Auth/AuthPage';

export function App() {
  return (
    <NoSlashHashRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <AppLayout>
              <Routes>
                <Route path="/" element={<Navigate to="/trang-chu" replace />} />
                <Route path="/trang-chu" element={<HomePage />} />
                <Route path="/kham-pha" element={<ExplorePage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/dang-theo-doi" element={<FollowingPage />} />
                <Route path="/following" element={<FollowingPage />} />
                <Route path="/dang-video" element={<UploadPage />} />
                <Route path="/upload" element={<UploadPage />} />
                <Route path="/video/:id" element={<VideoDetailPage />} />
                <Route path="/tim-kiem" element={<SearchPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/profile/:username" element={<ProfilePage />} />
                <Route path="/thong-bao" element={<NotificationsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/tin-nhan" element={<MessagesPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/cai-dat" element={<SettingsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/login" element={<AuthPage mode="login" />} />
                <Route path="/register" element={<AuthPage mode="register" />} />
                <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
                <Route path="/reset-password" element={<AuthPage mode="reset" />} />
                <Route path="*" element={<Navigate to="/trang-chu" replace />} />
              </Routes>
            </AppLayout>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </NoSlashHashRouter>
  );
}

export default App;
