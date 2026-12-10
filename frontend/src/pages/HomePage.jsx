import { Navigate, Route, Routes } from "react-router";
import HeaderHome from "../components/HeaderHome";
import HomeDashboard from "../components/HomeDashboard";
import DiscoverPeople from "../components/DiscoverPeople";
import InstitutionFavorites from "../components/InstitutionFavorites";
import ProfessionalHub from "../components/ProfessionalHub";
import MessagesPage from "./MessagesPage";
import OpportunityHub from "../components/OpportunityHub";
import NotificationCenter from "../components/NotificationCenter";
import LikesHistory from "../components/LikesHistory";
import ReceivedLikes from "../components/ReceivedLikes";
import PremiumPlanPage from "./PremiumPlanPage";
import PublicProfilePage from "./PublicProfilePage";
import InstitutionProfile from "../components/InstitutionProfile";
import TalentProfile from "../components/TalentProfile";
import ApplicationHistory from "../components/ApplicationHistory";
import AdminPanel from "../components/AdminPanel";
import { useAuth } from "../context/AuthContext";
import "../styles/home.css";
import "../styles/experience-refresh.css";


const HomePage = () => {
  const { user, isGuest } = useAuth();
  const isInstitution = !isGuest && user?.accountType === "INSTITUTION";

  return (
    <main className="home-page">
      <HeaderHome />
      <div className="home-tab-content">
        <Routes>
          <Route index element={<Navigate to="inicio" replace />} />
          <Route path="inicio" element={<HomeDashboard />} />
          <Route path="perfil" element={isInstitution
            ? <InstitutionProfile />
            : <TalentProfile />} />
          <Route path="descubrir" element={<DiscoverPeople />} />
          {!isGuest && <Route path="talento/:id" element={<PublicProfilePage />} />}
          {!isGuest && (isInstitution
            ? <Route path="favoritos" element={<InstitutionFavorites />} />
            : <><Route path="likes" element={<LikesHistory />} /><Route path="likes-recibidos" element={<ReceivedLikes />} /></>)}
          {!isGuest && <Route path="plan" element={<PremiumPlanPage />} />}
          {!isGuest && <Route path="contactos" element={<ProfessionalHub />} />}
          {!isGuest && <Route path="mensajes" element={<MessagesPage />} />}
          {!isGuest && <Route path="oportunidades" element={<OpportunityHub />} />}
          {!isGuest && !isInstitution && <Route path="postulaciones" element={<ApplicationHistory />} />}
          {!isGuest && user?.isAdmin && <Route path="admin" element={<AdminPanel />} />}
          {!isGuest && <Route path="notificaciones" element={<NotificationCenter />} />}
          <Route path="*" element={<Navigate to="inicio" replace />} />
        </Routes>
      </div>
    </main>
  );
};

export default HomePage;
