import { Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthPage from "./pages/AuthPage";
import HomePage from "./pages/HomePage";
import AppIntro from "./components/AppIntro";
import "./styles/brand-theme.css";

function App() {
  return (
    <AuthProvider>
      <AppIntro />
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route
          path="/home/*"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
