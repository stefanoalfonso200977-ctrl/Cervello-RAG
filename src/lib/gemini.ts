import { GoogleGenAI } from "@google/genai";

// Inizializza l'SDK Gemini. Utilizza automaticamente process.env.GEMINI_API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export type Message = {
  id: string;
  role: 'user' | 'model';
  text: string;
};

export type DocumentData = {
  id: string;
  name: string;
  type: 'pdf' | 'text';
  data: string; // base64 per pdf, testo normale per docx/txt
  size: number;
};

export async function askDocuments(
  documents: DocumentData[],
  question: string,
  history: Message[]
): Promise<string> {
  // Utilizziamo gemini-3-flash-preview
  const model = "gemini-3-flash-preview";

  let promptText = `Sei un assistente esperto. Rispondi alla domanda usando SOLO il contesto fornito nei documenti allegati.\n\n`;

  // Limitiamo la cronologia agli ultimi 6 messaggi (3 scambi) per risparmiare token
  const recentHistory = history.slice(-6);
  
  if (recentHistory.length > 0) {
    promptText += `Cronologia recente della conversazione:\n`;
    recentHistory.forEach(msg => {
      promptText += `${msg.role === 'user' ? 'Utente' : 'Assistente'}: ${msg.text}\n`;
    });
    promptText += `\n`;
  }

  promptText += `Nuova Domanda: ${question}\nRisposta:`;

  const parts: any[] = documents.map(doc => {
    if (doc.type === 'pdf') {
      return {
        inlineData: {
          mimeType: "application/pdf",
          data: doc.data,
        },
      };
    } else {
      return {
        text: `--- Inizio Documento: ${doc.name} ---\n${doc.data}\n--- Fine Documento: ${doc.name} ---\n`,
      };
    }
  });

  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        temperature: 0.2, // Mantengo la temperatura a 0.2 come nel tuo script originale
      }
    });

    return response.text || "Nessuna risposta generata.";
  } catch (error: any) {
    console.error("Errore durante la chiamata a Gemini:", error);
    
    const errorMessage = error.message || "";
    
    // Gestione specifica dell'errore di limite token (1 milione di token)
    if (errorMessage.includes("token count exceeds") || errorMessage.includes("1048576")) {
      throw new Error("I documenti caricati sono troppo grandi e superano il limite massimo di memoria del modello (1 milione di token). Prova a rimuovere qualche file o a caricare documenti più brevi.");
    }
    
    throw new Error("Si è verificato un errore durante l'analisi dei documenti. Assicurati che la tua chiave API sia valida e di avere una connessione internet attiva.");
  }
}
