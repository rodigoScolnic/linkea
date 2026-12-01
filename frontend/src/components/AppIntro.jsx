import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../context/AuthContext";
import "./AppIntro.css";

function AppIntro() {
  const [visible, setVisible] = useState(true);
  const [minimumTimeElapsed, setMinimumTimeElapsed] = useState(false);
  const reduceMotion = useReducedMotion();
  const { loading } = useAuth();

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setMinimumTimeElapsed(true),
      reduceMotion ? 450 : 1850
    );
    return () => window.clearTimeout(timeout);
  }, [reduceMotion]);

  useEffect(() => {
    if (minimumTimeElapsed && !loading) setVisible(false);
  }, [minimumTimeElapsed, loading]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="app-intro"
          role="status"
          aria-label="Linkea está iniciando"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.025, filter: "blur(5px)" }}
          transition={{ duration: reduceMotion ? 0.18 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="app-intro-glow app-intro-glow-one"
            animate={reduceMotion ? {} : { x: [0, 22, 0], y: [0, -18, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="app-intro-glow app-intro-glow-two"
            animate={reduceMotion ? {} : { x: [0, -18, 0], y: [0, 16, 0], scale: [1, 1.12, 1] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />

          <div className="app-intro-brand">
            <motion.svg
              className="app-intro-mark"
              viewBox="0 0 100 100"
              fill="none"
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.72, rotate: -12 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="linkea-intro-gradient" x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#8EA9F0" />
                  <stop offset="1" stopColor="#5275C5" />
                </linearGradient>
              </defs>
              <motion.path
                d="M63 12C45 12 31 26 31 44c0 12 7 22 18 27l9 5c8 5 13 11 13 18 0 8-6 14-14 14-7 0-12-5-12-12"
                stroke="url(#linkea-intro-gradient)"
                strokeWidth="9"
                strokeLinecap="round"
                initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.05, delay: 0.12, ease: "easeInOut" }}
              />
              <motion.path
                d="M37 30c-9 0-16 7-16 16s7 16 16 16h26c9 0 16 7 16 16s-7 16-16 16"
                stroke="url(#linkea-intro-gradient)"
                strokeWidth="8"
                strokeLinecap="round"
                initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, delay: 0.42, ease: "easeInOut" }}
              />
              <motion.circle
                cx="63"
                cy="12"
                r="5"
                fill="#8EA9F0"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.95, type: "spring", stiffness: 260, damping: 14 }}
              />
            </motion.svg>

            <motion.div
              className="app-intro-wordmark"
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 13 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.62, ease: [0.22, 1, 0.36, 1] }}
            >
              linkea<span>.</span>
            </motion.div>
            <motion.p
              className="app-intro-tagline"
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.95 }}
            >
              Talento que encuentra oportunidades
            </motion.p>
          </div>

          <motion.div
            className="app-intro-loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.35 }}
            aria-hidden="true"
          >
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: reduceMotion ? 0.2 : 1.15, delay: 0.82, ease: "easeInOut" }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AppIntro;
