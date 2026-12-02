export function notFound(req, res) {
  res.status(404).json({ error: "Ruta no encontrada." });
}

export function errorHandler(error, req, res, next) {
  console.error(error);
  if (error.status === 413 || error.type === "entity.too.large") {
    return res.status(413).json({ error: "La foto no puede superar los 5 MB." });
  }
  if (error.code === "P2002") {
    return res.status(409).json({ error: "Ese email o nombre de usuario ya está registrado." });
  }
  if (error.name === "ZodError") {
    return res.status(400).json({ error: "Datos inválidos.", details: error.issues });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status <= 599) {
    return res.status(error.status).json({
      error: error.status >= 500 && process.env.NODE_ENV === "production"
        ? "No se pudo completar la operación de pago."
        : error.message
    });
  }
  res.status(500).json({
    error: process.env.NODE_ENV === "production" ? "Ocurrió un error interno." : error.message
  });
}
