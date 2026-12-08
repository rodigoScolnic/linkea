import bcrypt from "bcryptjs";
import { prisma } from "../src/db.js";

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "linkea-avatars";

if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en backend/.env");
}

const passwordHash = await bcrypt.hash("LinkeaDemo2026!", 12);
const cities = ["Buenos Aires", "CABA", "La Plata", "Córdoba", "Rosario", "Mendoza", "Mar del Plata", "Santa Fe", "Salta", "Neuquén", "Tucumán", "San Juan"];
const registers = ["Soprano", "Mezzosoprano", "Contralto", "Contratenor", "Tenor", "Barítono", "Bajo"];
const experiences = ["Estudiante", "Amateur", "Semiprofesional", "Profesional"];
const languages = [["Español", "Italiano"], ["Español", "Inglés"], ["Español", "Francés", "Italiano"], ["Español", "Alemán"], ["Español", "Portugués", "Inglés"]];
const firstNames = [
  "Camila","Mateo","Valentina","Julián","Sofía","Tomás","Lucía","Bautista","Emilia","Felipe",
  "Martina","Nicolás","Abril","Santiago","Renata","Benjamín","Josefina","Leonardo","Mora","Gabriel",
  "Catalina","Franco","Agustina","Joaquín","Isabella","Lautaro","Florencia","Thiago","Julieta","Facundo",
  "Milagros","Bruno","Clara","Dante","Paula","Máximo","Victoria","Simón","Malena","Ezequiel",
  "Antonella","Ramiro","Pilar","Gael","Bianca","Lisandro","Olivia","Andrés","Amparo","Salvador"
];
const surnames = [
  "Torres","Rivas","Suárez","Ferreyra","Benítez","Acosta","Molina","Herrera","Navarro","Castro",
  "López","Vega","Giménez","Paz","Silva","Ortiz","Ruiz","Méndez","Cabrera","Domínguez",
  "Romero","Sosa","Álvarez","Medina","Quiroga","Aguirre","Peralta","Ibarra","Figueroa","Ponce"
];
const bios = [
  "Apasionado por la música y por descubrir nuevos escenarios.",
  "Disfruto del trabajo en equipo y de los proyectos artísticos independientes.",
  "En formación continua, con muchas ganas de compartir música.",
  "Me interesa explorar repertorio clásico y nuevas propuestas escénicas.",
  "La música es mi forma favorita de conectar con otras personas."
];
const repertoire = [
  ["La traviata", "La bohème"], ["Carmen", "Samson et Dalila"], ["Don Giovanni", "Le nozze di Figaro"],
  ["L'elisir d'amore", "Rigoletto"], ["Die Zauberflöte", "Don Pasquale"], ["Stabat Mater", "Gloria"]
];

const institutionNames = [
  "Teatro Lírico del Plata","Compañía Ópera Abierta","Conservatorio Alma Musical","Coro Metropolitano",
  "Agencia Vocalis","Teatro del Parque","Compañía Sur Escénico","Instituto de Música Aurora",
  "Coro de Cámara del Río","Agencia Scala Talentos","Teatro San Martín de las Artes","Ópera Nueva Córdoba",
  "Conservatorio Manuel de Falla","Coro Polifónico del Centro","Producciones Bell canto",
  "Teatro de la Ribera","Compañía Lírica Andina","Academia Vocal del Oeste","Coro Estable de Rosario",
  "Agencia Aria Management","Teatro del Bicentenario","Ópera Patagonia","Conservatorio del Litoral",
  "Coro Ciudad de Mendoza","Estudio Lírico del Sur","Teatro Municipal de la Música",
  "Compañía La Bohème","Instituto Superior de Arte Vocal","Coro Sinfónico del Norte","Agencia Prima Voce"
];
const institutionTypes = ["Teatro","Compañía","Conservatorio","Coro","Agencia"];
const specialties = [
  ["Ópera","Conciertos"], ["Formación vocal","Repertorio clásico"], ["Música coral","Oratorio"],
  ["Casting","Producción escénica"], ["Ópera contemporánea","Festivales"]
];

async function uploadImage(sourceUrl, storagePath) {
  const imageResponse = await fetch(sourceUrl);
  if (!imageResponse.ok) throw new Error(`No se pudo descargar la imagen: ${sourceUrl}`);
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  const contentType = imageResponse.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const upload = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${storagePath}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      "Content-Type": contentType,
      "x-upsert": "true"
    },
    body: bytes
  });
  if (!upload.ok) {
    const details = await upload.text();
    throw new Error(`Error subiendo ${storagePath} a Supabase Storage: ${details}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${storagePath}`;
}

try {
  let talentsCreated = 0;
  for (let i = 0; i < 50; i++) {
    const name = firstNames[i];
    const surname = surnames[i % surnames.length];
    const displayName = `${name} ${surname}`;
    const username = `talento_demo_${String(i + 1).padStart(2, "0")}`;
    const email = `${username}@linkea.test`;
    const gender = i % 2 === 0 ? "Femenino" : "Masculino";
    const portraitGender = gender === "Femenino" ? "women" : "men";
    const portraitNumber = Math.floor(i / 2) + 1;
    const user = await prisma.user.upsert({
      where: { username },
      update: {
        email,
        emailVerifiedAt: new Date(),
        accountType: "TALENT",
        profile: {
          upsert: {
            create: { displayName, vocalRegister: registers[i % registers.length] },
            update: { displayName, vocalRegister: registers[i % registers.length] }
          }
        }
      },
      create: {
        email, username, passwordHash, accountType: "TALENT", emailVerifiedAt: new Date(),
        profile: { create: { displayName, vocalRegister: registers[i % registers.length] } }
      }
    });
    const photoUrl = await uploadImage(
      `https://randomuser.me/api/portraits/${portraitGender}/${portraitNumber}.jpg`,
      `demo/talents/${username}.jpg`
    );
    const age = 21 + (i % 24);
    const birthDate = new Date(Date.UTC(new Date().getUTCFullYear() - age, (i * 3) % 12, 12));
    await prisma.profile.update({
      where: { userId: user.id },
      data: {
        displayName,
        bio: `PERFIL FICTICIO DE PRUEBA · ${bios[i % bios.length]}`,
        birthDate,
        city: cities[i % cities.length],
        vocalRegister: registers[i % registers.length],
        gender,
        languages: languages[i % languages.length],
        experience: experiences[i % experiences.length],
        repertoire: repertoire[i % repertoire.length],
        interests: ["Ópera","Teatro musical","Música de cámara"],
        photoUrl
      }
    });
    talentsCreated++;
  }

  let institutionsCreated = 0;
  for (let i = 0; i < 30; i++) {
    const name = institutionNames[i];
    const username = `institucion_demo_${String(i + 1).padStart(2, "0")}`;
    const email = `${username}@linkea.test`;
    const type = institutionTypes[i % institutionTypes.length];
    const user = await prisma.user.upsert({
      where: { username },
      update: {
        email,
        emailVerifiedAt: new Date(),
        accountType: "INSTITUTION",
        institutionProfile: {
          upsert: {
            create: { name, type },
            update: { name, type }
          }
        }
      },
      create: {
        email, username, passwordHash, accountType: "INSTITUTION", emailVerifiedAt: new Date(),
        institutionProfile: { create: { name, type } }
      }
    });
    const logoUrl = await uploadImage(
      `https://picsum.photos/seed/linkea-institution-${i + 1}/640/640`,
      `demo/institutions/${username}.jpg`
    );
    await prisma.institutionProfile.update({
      where: { userId: user.id },
      data: {
        name,
        type,
        description: `INSTITUCIÓN FICTICIA DE PRUEBA · ${name} desarrolla actividades de formación, producción y difusión de la música vocal.`,
        city: cities[(i * 2) % cities.length],
        country: "Argentina",
        website: null,
        specialties: specialties[i % specialties.length],
        logoUrl,
        isVerified: false
      }
    });
    institutionsCreated++;
  }

  console.log(`Seed completado: ${talentsCreated} talentos y ${institutionsCreated} instituciones con imágenes en Supabase Storage.`);
  console.log("Contraseña común de prueba: LinkeaDemo2026!");
} finally {
  await prisma.$disconnect();
}
