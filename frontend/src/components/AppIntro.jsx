import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../context/AuthContext";
import logoMark from "../assets/images/logo.png";
import introVideo from "../assets/images/Intro animada de Linkea.mp4";
import "./AppIntro.css";

function AppIntro() {
  const [visible, setVisible] = useState(true);
  const [videoEnded, setVideoEnded] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const videoRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const { loading } = useAuth();

  useEffect(() => {
    if (reduceMotion) {
      const timeout = window.setTimeout(() => setVideoEnded(true), 450);
      return () => window.clearTimeout(timeout);
    }

    // Safety fallback in case the browser cannot autoplay or decode the video.
    const timeout = window.setTimeout(() => setVideoEnded(true), 15000);
    return () => window.clearTimeout(timeout);
  }, [reduceMotion]);

  useEffect(() => {
    if (videoEnded && !loading) setVisible(false);
  }, [videoEnded, loading]);

  const handleVideoError = () => {
    setVideoFailed(true);
    setVideoEnded(true);
  };

  const enableSound = async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      video.muted = false;
      await video.play();
      setSoundEnabled(true);
    } catch {
      video.muted = true;
    }
  };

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
            {reduceMotion || videoFailed ? (
              <img className="app-intro-fallback" src={logoMark} alt="Linkea" />
            ) : (
              <video
                ref={videoRef}
                className="app-intro-video"
                src={introVideo}
                autoPlay
                muted
                playsInline
                preload="auto"
                aria-hidden="true"
                onEnded={() => setVideoEnded(true)}
                onError={handleVideoError}
              />
            )}
          </div>

          {!reduceMotion && !videoFailed && !soundEnabled && (
            <button className="app-intro-sound" type="button" onClick={enableSound}>
              Activar sonido
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AppIntro;
