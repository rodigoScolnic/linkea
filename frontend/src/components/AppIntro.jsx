import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../context/AuthContext";
import logoMark from "../assets/images/logo.png";
import "./AppIntro.css";

function AppIntro() {
  const [visible, setVisible] = useState(true);
  const [introFinished, setIntroFinished] = useState(false);
  const reduceMotion = useReducedMotion();
  const { loading } = useAuth();

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setIntroFinished(true),
      reduceMotion ? 250 : 1800
    );
    return () => window.clearTimeout(timeout);
  }, [reduceMotion]);

  useEffect(() => {
    if (introFinished && !loading) setVisible(false);
  }, [introFinished, loading]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="app-intro"
          role="status"
          aria-label="Linkea está iniciando"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015, filter: "blur(5px)" }}
          transition={{ duration: reduceMotion ? 0.18 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="app-intro-brand">
            <motion.img
              className="app-intro-fallback"
              src={logoMark}
              alt="Linkea"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AppIntro;
