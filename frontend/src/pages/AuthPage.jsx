import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import AuthForm from "../components/authForm";
import { useAuth } from "../context/AuthContext";
import { subscriptionApi } from "../services/api";
import authBackground from "../assets/images/auth-background.mp4";
import logo from "../assets/images/logo.png";
import "../styles/auth.css";

const AuthPage = () => {
  const { user, token, loading, isGuest, refreshSubscription } = useAuth();
  const navigate = useNavigate();
  const returnHandled = useRef(false);

  useEffect(() => {
    if (loading) return;

    const preapprovalId = new URLSearchParams(window.location.search).get("preapproval_id");
    if (preapprovalId && user && token && !returnHandled.current) {
      returnHandled.current = true;
      let active = true;

      async function confirmPaymentReturn() {
        try {
          await subscriptionApi.confirmReturn(token, preapprovalId);
          await refreshSubscription();
          if (active) navigate("/home/plan", { replace: true });
        } catch {
          // Keep the user inside Linkea; the plan page offers a safe manual status refresh.
          if (active) navigate("/home/plan?payment=verification-pending", { replace: true });
        }
      }

      confirmPaymentReturn();
      return () => { active = false; };
    }

    if (!preapprovalId && (user || isGuest)) navigate("/home", { replace: true });
  }, [loading, user, token, isGuest, navigate, refreshSubscription]);

  return (
    <main className="auth-page">
      <video className="auth-background" autoPlay muted loop playsInline>
        <source src={authBackground} type="video/mp4" />
      </video>

      <section className="auth-container">
        <img src={logo} alt="Linkea" className="auth-logo" />
        <AuthForm />
      </section>

      <footer>
        <p id="footerP">© 2026 Linkea. Todos los derechos reservados.</p>
      </footer>
    </main>
  );
};

export default AuthPage;
