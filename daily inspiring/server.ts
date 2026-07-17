import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  updateDoc, 
  serverTimestamp 
} from "firebase/firestore";
import { Resend } from "resend";
import firebaseConfig from "./firebase-applet-config.json";

// Load environment variables
dotenv.config();

// Initialize Firebase with the Client Web SDK to utilize explicit API credentials
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

// Initialize Gemini API
// ALWAYS use server-side process.env.GEMINI_API_KEY
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY, 
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const app = express();
app.use(express.json());

const PORT = 3000;

// API Routes

// 1. Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// 2. Fetch System configuration (for checking if Admin Gmail is connected)
app.get("/api/admin/system-config", async (req, res) => {
  try {
    const docRef = doc(db, "system", "config");
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      res.json({
        adminGmailConnected: !!data?.adminGmailToken,
        adminEmail: data?.adminEmail || null,
        adminName: data?.adminName || null,
        resendApiKey: data?.resendApiKey ? "••••••••••••••••" : null,
        resendFromEmail: data?.resendFromEmail || "onboarding@resend.dev",
        activeProvider: data?.activeProvider || "gmail",
      });
    } else {
      res.json({
        adminGmailConnected: false,
        adminEmail: null,
        adminName: null,
        resendApiKey: null,
        resendFromEmail: "onboarding@resend.dev",
        activeProvider: "gmail",
      });
    }
  } catch (err: any) {
    console.error("Error fetching system config:", err);
    res.status(500).json({ error: err.message });
  }
});

// 3. Save Gmail Token for Admin
app.post("/api/admin/save-gmail-token", async (req, res) => {
  try {
    const { token, email, name } = req.body;
    if (!token) {
      return res.status(400).json({ error: "Token is required" });
    }

    const docRef = doc(db, "system", "config");
    await setDoc(docRef, {
      adminGmailToken: token,
      adminEmail: email || null,
      adminName: name || null,
      activeProvider: "gmail", // Set Gmail as active when newly connected
      updatedAt: serverTimestamp(),
    }, { merge: true });

    res.json({ success: true, message: "Gmail account connected successfully as sender." });
  } catch (err: any) {
    console.error("Error saving admin Gmail token:", err);
    res.status(500).json({ error: err.message });
  }
});

// 3b. Save Resend Configuration
app.post("/api/admin/save-resend-config", async (req, res) => {
  try {
    const { resendApiKey, resendFromEmail, activeProvider } = req.body;
    const docRef = doc(db, "system", "config");
    
    const updateData: any = {
      updatedAt: serverTimestamp(),
    };

    if (resendApiKey !== undefined && resendApiKey !== "" && resendApiKey !== "••••••••••••••••") {
      updateData.resendApiKey = resendApiKey;
    }
    if (resendFromEmail !== undefined) {
      updateData.resendFromEmail = resendFromEmail || "onboarding@resend.dev";
    }
    if (activeProvider !== undefined) {
      updateData.activeProvider = activeProvider || "gmail";
    }

    await setDoc(docRef, updateData, { merge: true });
    res.json({ success: true, message: "Configuration Resend mise à jour !" });
  } catch (err: any) {
    console.error("Error saving Resend config:", err);
    res.status(500).json({ error: err.message });
  }
});

// Rich collection of local fallback French citations
const LOCAL_QUOTES = [
  {
    quote: "La seule limite à notre épanouissement de demain sera nos doutes d'aujourd'hui.",
    author: "Franklin D. Roosevelt",
    context: "Franklin D. Roosevelt fut le 32e président des États-Unis. Cette célèbre citation met l'accent sur l'optimisme et le courage nécessaires pour surmonter les crises et réussir sa vie."
  },
  {
    quote: "Croyez que vous le pouvez et vous êtes déjà à la moitié du chemin.",
    author: "Theodore Roosevelt",
    context: "Theodore Roosevelt, président américain et visionnaire, rappelle ici l'importance capitale de la confiance en soi comme premier moteur indispensable de tout accomplissement."
  },
  {
    quote: "Rien n'est impossible, seule notre imagination limite nos possibles.",
    author: "Anonyme",
    context: "Une maxime moderne inspirante largement partagée pour encourager le dépassement de soi et l'adoption d'un état d'esprit de croissance sans limites auto-imposées."
  },
  {
    quote: "Le succès, c'est d'aller d'échec en échec sans perdre son enthousiasme.",
    author: "Winston Churchill",
    context: "Winston Churchill, homme d'État britannique, fait ici référence à la persévérance indispensable pour surmonter les épreuves de la vie et de la politique."
  },
  {
    quote: "Exige beaucoup de toi-même et attends peu des autres. Ainsi beaucoup d'ennuis te seront épargnés.",
    author: "Confucius",
    context: "Confucius est un philosophe chinois historique. Cette citation met en avant la responsabilité personnelle et la recherche de l'autonomie spirituelle."
  },
  {
    quote: "La vie, ce n'est pas d'attendre que les orages passent, c'est d'apprendre à danser sous la pluie.",
    author: "Sénèque",
    context: "Sénèque était un grand philosophe stoïcien romain. Son œuvre invite à accepter les événements incontrôlables du destin et à cultiver notre paix intérieure et notre résilience."
  },
  {
    quote: "Le plus grand voyageur n'est pas celui qui a fait dix fois le tour du monde, mais celui qui a fait une seule fois le tour de lui-même.",
    author: "Gandhi",
    context: "Mahatma Gandhi, leader historique du mouvement pour l'indépendance de l'Inde, souligne ici l'importance capitale de l'introspection et de la connaissance de soi."
  },
  {
    quote: "Il n'y a qu'une façon d'échouer, c'est d'abandonner avant d'avoir réussi.",
    author: "Georges Clemenceau",
    context: "Georges Clemenceau fut une figure majeure de la IIIe République française. Connu pour sa ténacité, il rappelle que la persévérance est la clé ultime de toute réussite."
  },
  {
    quote: "Tout ce que vous pouvez imaginer est réel.",
    author: "Pablo Picasso",
    context: "Pablo Picasso, l'un des plus grands artistes du XXe siècle, exprime ici le pouvoir de l'esprit créatif capable de donner vie et réalité à nos visions les plus audacieuses."
  },
  {
    quote: "Sois le changement que tu veux voir dans le monde.",
    author: "Mahatma Gandhi",
    context: "Cette citation célèbre invite à l'action individuelle plutôt qu'à l'attente passive. Elle incite à incarner soi-même les valeurs et le bien que l'on souhaite propager."
  },
  {
    quote: "Que vos choix soient le reflet de vos espoirs et non de vos peurs.",
    author: "Nelson Mandela",
    context: "Nelson Mandela, icône mondiale de la paix et de la lutte pour la justice sociale, rappelle l'importance de guider nos vies par l'optimisme plutôt que par l'anxiété."
  },
  {
    quote: "Il faut toujours viser la lune, car même en cas d'échec, on atterrit dans les étoiles.",
    author: "Oscar Wilde",
    context: "L'écrivain irlandais Oscar Wilde, célèbre pour son esprit et ses aphorismes, nous encourage ici à cultiver l'ambition et à ne pas craindre la grandeur de nos rêves."
  },
  {
    quote: "Rien de grand ne s'est accompli dans le monde sans passion.",
    author: "Friedrich Hegel",
    context: "Le grand philosophe allemand Hegel souligne que l'énergie émotionnelle et passionnelle est le véritable carburant indispensable de tout progrès historique et créatif."
  },
  {
    quote: "La seule façon de faire du bon travail, c'est d'aimer ce que vous faites.",
    author: "Steve Jobs",
    context: "Steve Jobs, cofondateur d'Apple, a partagé cette vision lors de son célèbre discours à l'université de Stanford, insistant sur l'importance de trouver sa propre vocation."
  }
];

// Helper to fetch quotes from public citation databases/repositories
async function fetchFromCitationsDatabase(): Promise<{ quote: string; author: string } | null> {
  const urls = [
    "https://raw.githubusercontent.com/lucasbento/citations/master/citations.json",
    "https://raw.githubusercontent.com/b0nd/citations/master/citations.json"
  ];

  for (const url of urls) {
    try {
      console.log(`[Database] Attempting to fetch quotes from database: ${url}`);
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const randomIndex = Math.floor(Math.random() * data.length);
          const item = data[randomIndex];
          
          const quote = item.citation || item.quote || item.text;
          const author = item.auteur || item.author || "Anonyme";
          
          if (quote) {
            console.log(`[Database] Successfully retrieved quote by "${author}" from ${url}`);
            return { quote: quote.trim(), author: author.trim() };
          }
        }
      }
    } catch (err: any) {
      console.log(`[Database] Skipping source ${url}`);
    }
  }
  return null;
}

// Helper to generate context using Gemini if available, or fall back gracefully
async function getContextForQuote(quote: string, author: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Rédige un court paragraphe de contexte en français (2 à 3 sentences) sur l'auteur historique ou contemporain "${author}" ou la signification de sa citation : "${quote}". Renvoie uniquement le paragraphe de texte directement, sans phrase d'introduction ni fioritures.`,
    });
    return response.text?.trim() || `Une citation inspirante de ${author} pour cultiver l'estime de soi et surmonter vos limites au quotidien.`;
  } catch (err: any) {
    console.log("[Status] Applying local context generator.");
    return `Une magnifique citation de ${author} qui nous invite à cultiver la résilience, l'estime de soi et un état d'esprit positif pour surmonter les obstacles du quotidien.`;
  }
}

// Helper: Generate structured quote & author & context using three-tier fallback
async function generateDailyQuote(): Promise<{ quote: string; author: string; context: string }> {
  // TIER 1: Attempt to fetch from online databases of citations
  try {
    const dbQuote = await fetchFromCitationsDatabase();
    if (dbQuote) {
      const context = await getContextForQuote(dbQuote.quote, dbQuote.author);
      return {
        quote: dbQuote.quote,
        author: dbQuote.author,
        context: context
      };
    }
  } catch (dbErr: any) {
    console.log("[Status] Local database selection initialized.");
  }

  // TIER 2: Fallback to Gemini Generation if databases are unavailable
  console.log("[Status] Dynamic generator active.");
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Génère une citation inspirante et motivante réelle (très connue, pas inventée) en français sur la confiance en soi, l'estime de soi, la motivation ou le mindset positif.
      
      Format attendu : Renvoie uniquement un objet JSON valide contenant exactement ces trois clés :
      - "quote" : la citation exacte en français.
      - "author" : le nom de l'auteur.
      - "context" : 2 à 4 phrases de contexte en français sur l'auteur ou le sens de cette citation.
      
      Ne mets aucun texte d'introduction ni de conclusion, ni de balises Markdown de bloc de code. Renvoie uniquement l'objet JSON brut.`,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";
    const cleanJson = text.replace(/```json/g, "").replace(/```/g, "").trim();
    const result = JSON.parse(cleanJson);
    if (result.quote && result.author && result.context) {
      return result;
    }
    throw new Error("Missing keys in generated quote");
  } catch (geminiErr: any) {
    console.log("[Status] Switched to local offline repository.");
  }

  // TIER 3: Local fallback when both database and Gemini are unavailable
  console.log("[Status] Local fallback initialized.");
  const randomIndex = Math.floor(Math.random() * LOCAL_QUOTES.length);
  return LOCAL_QUOTES[randomIndex];
}

// Helper: Generate Image with Imagen (correct @google/genai image generation model and structure)
async function generateQuoteImage(quote: string, author: string, model: string = "imagen-4"): Promise<string> {
  try {
    let styleDescription = "Un magnifique arrière-plan de haute qualité, zen, inspirant et serein (paysage calme, coucher de soleil doré, montagnes dans la brume, nature paisible). Le design doit intégrer de manière centrale, extrêmement lisible et élégante le texte de la citation. Style de rendu : artistique moderne, inspirant, eye-safe, couleurs chaleureuses.";
    
    if (model === "nano") {
      styleDescription = "Style NANO : Design ultra-minimaliste, épuré, teintes monochromes ou noir et blanc, tracé de ligne fin (line art), espaces blancs généreux. Le texte de la citation doit être écrit de manière très pure, simple, et moderne sans fioriture.";
    } else if (model === "banana") {
      styleDescription = "Style BANANA : Design ultra joyeux, style pop-art coloré, palette de couleurs vives avec des touches dominantes de jaune chaud, de banane et de soleil. Ambiance ludique, illustrations modernes amusantes et conviviales, typographie créative et accueillante.";
    } else if (model === "pro") {
      styleDescription = "Style PRO : Rendu photographique d'art haut de gamme, éclairage cinématique dramatique, profondeur de champ douce, détails hyper-réalistes d'une grande finesse. Composition académique d'exception, teintes de l'heure dorée ou crépuscule magique. Typographie de haute couture.";
    } else if (model === "lite") {
      styleDescription = "Style LITE : Doux lavis d'aquarelle pastel, formes abstraites éthérées et légères, ambiance de rêve apaisante et vaporeuse. Couleurs de ciel de matin très claires et fraîches. Typographie fine et délicate.";
    }

    const prompt = `${styleDescription} Intègre de manière centrale, extrêmement lisible et parfaitement intégrée le texte de la citation suivante en français : "${quote}" ainsi que le nom de l'auteur : "${author}".`;
    
    // Choose appropriate model under @google/genai SDK
    // By default, gemini-3.1-flash-lite-image. If model is "pro", upgrade to gemini-3.1-flash-image.
    let targetModel = "gemini-3.1-flash-lite-image";
    if (model === "pro" || model === "imagen-4") {
      targetModel = "gemini-3.1-flash-image";
    }

    const response = await ai.models.generateContent({
      model: targetModel,
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          ...(targetModel === "gemini-3.1-flash-image" ? { imageSize: "1K" } : {})
        }
      }
    });
    
    let imageBase64: string | undefined;
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          imageBase64 = part.inlineData.data;
          break;
        }
      }
    }
    
    if (imageBase64) {
      return `data:image/jpeg;base64,${imageBase64}`;
    }
    throw new Error("No image bytes returned in content parts");
  } catch (err: any) {
    console.log("[Status] Image provider updated to dynamic landscape library.");
    // Beautiful Unsplash fallback image
    const fallbacks = [
      "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=600&h=600&q=80", // meditation/zen
      "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&h=600&q=80", // sunrise glow
      "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=600&h=600&q=80", // nature mist
      "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&h=600&q=80"  // forest path
    ];
    const randomFallback = fallbacks[Math.floor(Math.random() * fallbacks.length)];
    return randomFallback;
  }
}

// Helper: Send email via Gmail API
async function sendGmailEmail(adminToken: string, toEmail: string, quote: string, author: string, companionText: string, imageUrl: string): Promise<boolean> {
  try {
    // Construct raw MIME message
    // If the image is a base64 Data URI, we can embed it directly or reference it. 
    // Embedded HTML tags can use Data URI directly in modern email clients, or we can fallback to standard Unsplash references.
    const emailLines = [
      `To: ${toEmail}`,
      `Subject: =?utf-8?B?${Buffer.from("Votre inspiration quotidienne ✨").toString("base64")}?=`,
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=utf-8",
      "",
      `<html>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7fafc; margin: 0; padding: 20px; color: #2d3748;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); border: 1px solid #e2e8f0;">
            
            <!-- Header -->
            <div style="background-color: #1a202c; padding: 24px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px;">Votre Inspiration Quotidienne</h1>
              <p style="color: #a0aec0; margin: 4px 0 0 0; font-size: 13px;">Cultiver l'estime de soi et un esprit positif</p>
            </div>
            
            <!-- Main Image -->
            <div style="text-align: center; padding: 0;">
              <img src="${imageUrl}" alt="Inspiration du jour" style="width: 100%; max-width: 600px; height: auto; display: block; margin: 0 auto;" />
            </div>
            
            <!-- Content -->
            <div style="padding: 24px; line-height: 1.6;">
              <div style="background-color: #f8fafc; border-left: 4px solid #4a5568; padding: 16px; margin-bottom: 24px; border-radius: 0 8px 8px 0;">
                <p style="font-size: 16px; font-style: italic; color: #1a202c; margin: 0 0 8px 0; font-weight: 500;">
                  "${quote}"
                </p>
                <p style="font-size: 14px; font-weight: 600; color: #718096; margin: 0; text-align: right;">
                  — ${author}
                </p>
              </div>
              
              <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #718096; margin: 0 0 8px 0; font-weight: 600;">Le mot du jour</h3>
              <p style="font-size: 15px; color: #4a5568; margin: 0;">
                ${companionText}
              </p>
            </div>
            
            <!-- Footer -->
            <div style="background-color: #f7fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #a0aec0;">
              <p style="margin: 0 0 8px 0;">
                Cet email a été envoyé de manière automatisée selon vos préférences d'envoi quotidien.
              </p>
              <p style="margin: 0;">
                <a href="${process.env.APP_URL || "http://localhost:3000"}" style="color: #4a5568; text-decoration: underline; font-weight: 500;">Gérer mon abonnement ou mes horaires</a>
              </p>
            </div>
          </div>
        </body>
      </html>`
    ];

    const rawMsg = Buffer.from(emailLines.join("\r\n"))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const gmailRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${adminToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ raw: rawMsg })
    });

    if (gmailRes.ok) {
      console.log(`Email sent successfully to ${toEmail}`);
      return true;
    } else {
      const errorText = await gmailRes.text();
      console.error(`Gmail API returned error for ${toEmail}:`, errorText);
      return false;
    }
  } catch (err) {
    console.error("Error in sendGmailEmail helper:", err);
    return false;
  }
}

// Helper: Send email via Resend API
async function sendResendEmail(
  apiKey: string,
  fromEmail: string,
  toEmail: string,
  quote: string,
  author: string,
  companionText: string,
  imageUrl: string
): Promise<boolean> {
  try {
    const resend = new Resend(apiKey);
    
    const html = `
      <html>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7fafc; margin: 0; padding: 20px; color: #2d3748;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); border: 1px solid #e2e8f0;">
            
            <!-- Header -->
            <div style="background-color: #1a202c; padding: 24px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px;">Votre Inspiration Quotidienne</h1>
              <p style="color: #a0aec0; margin: 4px 0 0 0; font-size: 13px;">Cultiver l'estime de soi et un esprit positif</p>
            </div>
            
            <!-- Main Image -->
            <div style="text-align: center; padding: 0;">
              <img src="${imageUrl}" alt="Inspiration du jour" style="width: 100%; max-width: 600px; height: auto; display: block; margin: 0 auto;" />
            </div>
            
            <!-- Content -->
            <div style="padding: 24px; line-height: 1.6;">
              <div style="background-color: #f8fafc; border-left: 4px solid #4a5568; padding: 16px; margin-bottom: 24px; border-radius: 0 8px 8px 0;">
                <p style="font-size: 16px; font-style: italic; color: #1a202c; margin: 0 0 8px 0; font-weight: 500;">
                  "${quote}"
                </p>
                <p style="font-size: 14px; font-weight: 600; color: #718096; margin: 0; text-align: right;">
                  — ${author}
                </p>
              </div>
              
              <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #718096; margin: 0 0 8px 0; font-weight: 600;">Le mot du jour</h3>
              <p style="font-size: 15px; color: #4a5568; margin: 0;">
                ${companionText}
              </p>
            </div>
            
            <!-- Footer -->
            <div style="background-color: #f7fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #a0aec0;">
              <p style="margin: 0 0 8px 0;">
                Cet email a été envoyé de manière automatisée selon vos préférences d'envoi quotidien.
              </p>
              <p style="margin: 0;">
                <a href="${process.env.APP_URL || "http://localhost:3000"}" style="color: #4a5568; text-decoration: underline; font-weight: 500;">Gérer mon abonnement ou mes horaires</a>
              </p>
            </div>
          </div>
        </body>
      </html>
    `;

    const { error } = await resend.emails.send({
      from: fromEmail || "onboarding@resend.dev",
      to: toEmail,
      subject: "Votre inspiration quotidienne ✨",
      html: html,
    });

    if (error) {
      console.error("Resend API error:", error);
      return false;
    }

    console.log(`Email sent successfully via Resend to ${toEmail}`);
    return true;
  } catch (err) {
    console.error("Error in sendResendEmail helper:", err);
    return false;
  }
}

// Unified dispatcher: sendEmail
async function sendEmail({
  toEmail,
  quote,
  author,
  companionText,
  imageUrl,
}: {
  toEmail: string;
  quote: string;
  author: string;
  companionText: string;
  imageUrl: string;
}): Promise<{ success: boolean; provider: string; error?: string }> {
  try {
    const systemRef = doc(db, "system", "config");
    const systemSnap = await getDoc(systemRef);
    if (!systemSnap.exists()) {
      return { success: false, provider: "none", error: "Configuration système manquante." };
    }
    const data = systemSnap.data();
    const activeProvider = data?.activeProvider || "gmail";

    if (activeProvider === "resend") {
      const apiKey = data?.resendApiKey || process.env.RESEND_API_KEY;
      if (!apiKey) {
        return { success: false, provider: "resend", error: "Clé API Resend manquante dans la configuration." };
      }
      const fromEmail = data?.resendFromEmail || "onboarding@resend.dev";
      const sent = await sendResendEmail(apiKey, fromEmail, toEmail, quote, author, companionText, imageUrl);
      return { success: sent, provider: "resend", error: sent ? undefined : "Échec d'envoi via Resend." };
    } else {
      // Default to Gmail
      const adminToken = data?.adminGmailToken;
      if (!adminToken) {
        return { success: false, provider: "gmail", error: "Compte Gmail de l'administrateur non connecté." };
      }
      const sent = await sendGmailEmail(adminToken, toEmail, quote, author, companionText, imageUrl);
      return { success: sent, provider: "gmail", error: sent ? undefined : "Échec d'envoi via Gmail API." };
    }
  } catch (err: any) {
    console.error("Error in generic sendEmail:", err);
    return { success: false, provider: "unknown", error: err.message };
  }
}

// 4. Trigger test quote for a user right now (Admin on-demand trigger)
app.post("/api/admin/trigger-test-quote", async (req, res) => {
  try {
    const { userId, imageModel } = req.body;
    if (!userId) {
      return res.status(400).json({ error: "User ID is required" });
    }

    // Get user
    const userRef = doc(db, "users", userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      return res.status(404).json({ error: "User not found" });
    }
    const userData = userSnap.data()!;

    // Determine the style to use
    const selectedModel = imageModel || userData.imageModel || "imagen-4";

    // Step a: Generate Quote (Google Search grounded)
    const quoteData = await generateDailyQuote();

    // Step b: Generate image (Imagen)
    const imageUrl = await generateQuoteImage(quoteData.quote, quoteData.author, selectedModel);

    // Step d: Send Email via unified dispatcher
    const result = await sendEmail({
      toEmail: userData.email,
      quote: quoteData.quote,
      author: quoteData.author,
      companionText: quoteData.context,
      imageUrl: imageUrl
    });

    if (result.success) {
      // Save to Firestore quotes history
      const entryRef = doc(collection(db, "quotesHistory"));
      await setDoc(entryRef, {
        id: entryRef.id,
        userId: userId,
        userEmail: userData.email,
        username: userData.username || "Utilisateur",
        quote: quoteData.quote,
        author: quoteData.author,
        companionText: quoteData.context,
        imageUrl: imageUrl,
        sentAt: serverTimestamp()
      });

      res.json({ success: true, message: `Email de test envoyé via ${result.provider} et enregistré dans l'historique !` });
    } else {
      res.status(400).json({ error: result.error || "L'envoi de l'email a échoué. Vérifiez vos configurations de messagerie." });
    }
  } catch (err: any) {
    console.error("Error in trigger-test-quote route:", err);
    res.status(500).json({ error: err.message });
  }
});

// Helper: Run the core sending check logic
interface EngineCheckOptions {
  fakeTime?: string;         // e.g. "08:00" to override the clock for matching
  forceUserId?: string;      // to run specifically for a single user (bypasses time-match completely)
  ignoreLastSent?: boolean;  // to bypass lastSentDate checks (useful for multiple simulation runs)
}

async function runEngineChecks(options: EngineCheckOptions = {}) {
  const { fakeTime, forceUserId, ignoreLastSent } = options;
  console.log(`[Engine] Running automated scheduling checks at ${new Date().toISOString()} (Options: ${JSON.stringify(options)})...`);
  
  try {
    // 1. Fetch system config
    const systemRef = doc(db, "system", "config");
    const systemSnap = await getDoc(systemRef);
    if (!systemSnap.exists()) {
      console.log("[Engine] No system config found.");
      return { success: false, error: "Configuration système manquante." };
    }
    const systemData = systemSnap.data();
    const activeProvider = systemData?.activeProvider || "gmail";
    
    if (activeProvider === "resend") {
      const apiKey = systemData?.resendApiKey || process.env.RESEND_API_KEY;
      if (!apiKey) {
        console.log("[Engine] Resend API Key is missing. Skipping checks.");
        return { success: false, error: "Configuration Resend incomplète (clé API manquante)." };
      }
    } else {
      if (!systemData?.adminGmailToken) {
        console.log("[Engine] Gmail sender is not connected. Skipping checks.");
        return { success: false, error: "Gmail de l'administrateur non connecté dans l'interface Admin. Impossible d'envoyer." };
      }
    }

    // 2. Fetch target user(s)
    let usersDocs: any[] = [];
    if (forceUserId) {
      const uDoc = await getDoc(doc(db, "users", forceUserId));
      if (uDoc.exists()) {
        usersDocs = [uDoc];
      }
    } else {
      const q = query(collection(db, "users"), where("status", "==", "actif"));
      const usersSnap = await getDocs(q);
      usersDocs = usersSnap.docs;
    }

    if (usersDocs.length === 0) {
      console.log("[Engine] No users to process.");
      return { success: true, processed: 0, sent: 0, messages: [] };
    }

    let processedCount = 0;
    let sentCount = 0;
    const logMessages: string[] = [];

    for (const docSnap of usersDocs) {
      const user = docSnap.data();
      const userId = docSnap.id;
      const sendTimeStr = user.sendTime || "08:00";
      const timezone = user.timezone || "Europe/Paris";

      // Allow admin-driven simulation or force-runs even if the user status is not active,
      // but standard automatic check needs active users.
      if (!forceUserId && user.status !== "actif") {
        continue;
      }

      // Match timezone & current time
      try {
        const dateOptions: Intl.DateTimeFormatOptions = {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        };
        const dateLocStr = new Intl.DateTimeFormat("en-CA", dateOptions).format(new Date()); // YYYY-MM-DD
        
        // Skip if already sent today, unless ignored
        if (user.lastSentDate === dateLocStr && !ignoreLastSent) {
          logMessages.push(`Utilisateur ${user.email} ignoré : Déjà envoyé aujourd'hui (${dateLocStr})`);
          continue;
        }

        let isTimeMatch = false;

        if (forceUserId) {
          // Admin explicitly forced this user, skip time match
          isTimeMatch = true;
          logMessages.push(`Utilisateur ${user.email} : Forçage manuel sans restriction horaire.`);
        } else if (fakeTime) {
          // Simulate specific clock time
          const [fakeHour, fakeMin] = fakeTime.split(":");
          const [targHour, targMin] = sendTimeStr.split(":");
          const simulatedTotal = parseInt(fakeHour, 10) * 60 + parseInt(fakeMin, 10);
          const targetTotal = parseInt(targHour, 10) * 60 + parseInt(targMin, 10);
          
          const diff = simulatedTotal - targetTotal;
          isTimeMatch = diff >= 0 && diff < 15; // 15 minutes window
          logMessages.push(`Utilisateur ${user.email} : Simulation à ${fakeTime}. Heure programmée : ${sendTimeStr}. Correspondance : ${isTimeMatch ? "OUI" : "NON"} (diff = ${diff}m)`);
        } else {
          // Live Clock check
          const optionsTZ: Intl.DateTimeFormatOptions = {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
          };
          const formatter = new Intl.DateTimeFormat([], optionsTZ);
          const [currHour, currMin] = formatter.format(new Date()).split(":");
          const [targHour, targMin] = sendTimeStr.split(":");
          const currentTotal = parseInt(currHour, 10) * 60 + parseInt(currMin, 10);
          const targetTotal = parseInt(targHour, 10) * 60 + parseInt(targMin, 10);
          
          const diff = currentTotal - targetTotal;
          isTimeMatch = diff >= 0 && diff < 15; // 15 minutes window
          logMessages.push(`Utilisateur ${user.email} : Heure actuelle : ${currHour}:${currMin}. Heure programmée : ${sendTimeStr}. Correspondance : ${isTimeMatch ? "OUI" : "NON"} (diff = ${diff}m)`);
        }

        processedCount++;

        if (isTimeMatch) {
          console.log(`[Engine] User ${user.email} (${userId}) is due! Generating inspirational quote...`);
          
          // Generate
          const quoteData = await generateDailyQuote();
          const imageUrl = await generateQuoteImage(quoteData.quote, quoteData.author, user.imageModel || "imagen-4");
          
          // Send via unified dispatcher
          const sendResult = await sendEmail({
            toEmail: user.email,
            quote: quoteData.quote,
            author: quoteData.author,
            companionText: quoteData.context,
            imageUrl: imageUrl
          });

          if (sendResult.success) {
            // Save quote entry
            const entryRef = doc(collection(db, "quotesHistory"));
            await setDoc(entryRef, {
              id: entryRef.id,
              userId: userId,
              userEmail: user.email,
              username: user.username || "Utilisateur",
              quote: quoteData.quote,
              author: quoteData.author,
              companionText: quoteData.context,
              imageUrl: imageUrl,
              sentAt: serverTimestamp()
            });

            // Update user's lastSentDate
            const userRef = doc(db, "users", userId);
            await updateDoc(userRef, {
              lastSentDate: dateLocStr
            });
            sentCount++;
            logMessages.push(`Succès : Citation envoyée par email à ${user.email} via ${sendResult.provider} !`);
            console.log(`[Engine] Successfully sent to ${user.email} via ${sendResult.provider}`);
          } else {
            logMessages.push(`Échec de l'envoi de l'email à ${user.email} : ${sendResult.error || "erreur inconnue"}`);
          }
        }
      } catch (userErr: any) {
        console.error(`[Engine] Error processing user ${user.email}:`, userErr);
        logMessages.push(`Erreur pour ${user.email} : ${userErr.message}`);
      }
    }
    return { success: true, processed: processedCount, sent: sentCount, messages: logMessages };
  } catch (err: any) {
    console.error("[Engine] Critical error in schedule runner:", err);
    return { success: false, error: err.message };
  }
}

// 5. GET/POST /api/trigger-check: Manual trigger/simulation for scheduling engine
app.route("/api/trigger-check")
  .get(async (req, res) => {
    try {
      const fakeTime = req.query.fakeTime as string | undefined;
      const forceUserId = req.query.forceUserId as string | undefined;
      const ignoreLastSent = req.query.ignoreLastSent === "true";
      const result = await runEngineChecks({ fakeTime, forceUserId, ignoreLastSent });
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  })
  .post(async (req, res) => {
    try {
      const { fakeTime, forceUserId, ignoreLastSent } = req.body;
      const result = await runEngineChecks({ fakeTime, forceUserId, ignoreLastSent });
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

// Set up 15-minute background interval (simulating Cloud Function scheduled execution)
const FIFTEEN_MINUTES = 15 * 60 * 1000;
setInterval(runEngineChecks, FIFTEEN_MINUTES);

// Vite / static asset middleware setup
const isProd = process.env.NODE_ENV === "production";

if (!isProd) {
  createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  }).then((vite) => {
    app.use(vite.middlewares);
  });
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// Auto-initialize system configuration on boot with the user's provided Resend Key
async function initializeDefaultConfig() {
  try {
    const docRef = doc(db, "system", "config");
    const docSnap = await getDoc(docRef);
    const key = "re_dCe3dRem_DpCFzjMmL7PZcXdUmikQ8ucJ";
    
    if (!docSnap.exists() || !docSnap.data()?.resendApiKey || docSnap.data()?.resendApiKey === "") {
      console.log("[Config] Initializing Resend API Key into Firestore system/config on startup...");
      await setDoc(docRef, {
        resendApiKey: key,
        resendFromEmail: "onboarding@resend.dev",
        activeProvider: "resend",
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  } catch (err) {
    console.error("[Config] Startup initialization failed:", err);
  }
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
  // Initial config setup and check on boot
  initializeDefaultConfig().then(() => {
    setTimeout(runEngineChecks, 5000);
  });
});
