import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, Send, Bot, User, Trash2, Loader2, Info, Plus } from 'lucide-react';
import Markdown from 'react-markdown';
import * as mammoth from 'mammoth';
import { askDocuments, Message, DocumentData } from './lib/gemini';

export default function App() {
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    setIsUploading(true);
    const newDocs: DocumentData[] = [];

    for (const file of selectedFiles) {
      try {
        if (file.type === 'application/pdf') {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve((reader.result as string).split(',')[1]);
            reader.readAsDataURL(file);
          });
          newDocs.push({
            id: Math.random().toString(36).substring(7),
            name: file.name,
            type: 'pdf',
            data: base64,
            size: file.size
          });
        } else if (file.name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          newDocs.push({
            id: Math.random().toString(36).substring(7),
            name: file.name,
            type: 'text',
            data: result.value,
            size: file.size
          });
        } else if (file.type === 'text/plain') {
          const text = await file.text();
          newDocs.push({
            id: Math.random().toString(36).substring(7),
            name: file.name,
            type: 'text',
            data: text,
            size: file.size
          });
        } else {
          alert(`Formato non supportato per il file: ${file.name}. Usa PDF, DOCX o TXT.`);
        }
      } catch (err) {
        console.error(`Errore nel caricamento di ${file.name}:`, err);
        alert(`Errore nel caricamento di ${file.name}`);
      }
    }

    setDocuments(prev => [...prev, ...newDocs]);
    setIsUploading(false);
    
    // Reset input
    e.target.value = '';
  };

  const handleRemoveFile = (idToRemove: string) => {
    setDocuments(prev => prev.filter(doc => doc.id !== idToRemove));
    // Se rimuoviamo tutti i file, resettiamo la chat
    if (documents.length === 1) {
      setMessages([]);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || documents.length === 0 || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await askDocuments(documents, userMessage.text, messages);
      
      const modelMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
      };
      
      setMessages((prev) => [...prev, modelMessage]);
    } catch (error: any) {
      console.error(error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: `❌ ${error instanceof Error ? error.message : "Si è verificato un errore durante l'elaborazione della richiesta."}`,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-100 p-2 rounded-lg">
            <Bot className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Cervello RAG (Gemini 3.0)</h1>
            <p className="text-xs text-slate-500 font-medium">Supporto Multi-Documento (PDF, DOCX, TXT)</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6">
        
        {/* Info Banner */}
        {documents.length === 0 && (
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3 text-blue-800 text-sm leading-relaxed">
            <Info className="w-5 h-5 flex-shrink-0 text-blue-500 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Architettura Semplificata & Multi-File</p>
              <p>
                Ho trasformato il tuo script Python in un'app web. Invece di usare LangChain e ChromaDB, 
                questa app sfrutta l'enorme finestra di contesto di Gemini per analizzare <strong>più documenti contemporaneamente</strong> (PDF, Word e TXT).
              </p>
            </div>
          </div>
        )}

        {/* Upload Section */}
        {documents.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl bg-white p-12 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/50">
            <div className="bg-indigo-100 p-4 rounded-full mb-4">
              <Upload className="w-8 h-8 text-indigo-600" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Carica i tuoi documenti</h2>
            <p className="text-slate-500 mb-6 max-w-sm">
              Carica le tue dispense (PDF, DOCX, TXT). Puoi caricare più file contemporaneamente per espandere la memoria dell'assistente.
            </p>
            <label className="cursor-pointer inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors shadow-sm">
              {isUploading ? 'Caricamento in corso...' : 'Seleziona File'}
              <input 
                type="file" 
                multiple
                className="hidden" 
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" 
                onChange={handleFileUpload}
                disabled={isUploading}
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-col h-[calc(100vh-12rem)] bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            
            {/* Active Files Bar */}
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center gap-2 overflow-x-auto">
              {documents.map(doc => (
                <div key={doc.id} className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 flex-shrink-0 shadow-sm">
                  <FileText className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                  <span className="text-xs font-medium max-w-[120px] truncate" title={doc.name}>{doc.name}</span>
                  <button 
                    onClick={() => handleRemoveFile(doc.id)}
                    className="ml-1 text-slate-400 hover:text-red-500 transition-colors"
                    title="Rimuovi file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              
              <label className="flex items-center gap-1 bg-indigo-50 text-indigo-600 border border-indigo-100 hover:bg-indigo-100 rounded-lg px-3 py-1.5 flex-shrink-0 cursor-pointer transition-colors text-xs font-medium">
                <Plus className="w-4 h-4" />
                Aggiungi File
                <input 
                  type="file" 
                  multiple
                  className="hidden" 
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" 
                  onChange={handleFileUpload}
                  disabled={isUploading}
                />
              </label>
              {isUploading && <Loader2 className="w-4 h-4 animate-spin text-indigo-500 ml-2" />}
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                  <Bot className="w-12 h-12 opacity-20" />
                  <p className="text-center max-w-sm">
                    {documents.length} document{documents.length === 1 ? 'o' : 'i'} in memoria. Fai una domanda sui concetti principali!
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                    </div>
                    <div className={`max-w-[80%] rounded-2xl px-5 py-3.5 ${
                      msg.role === 'user' 
                        ? 'bg-indigo-600 text-white rounded-tr-none' 
                        : 'bg-slate-100 text-slate-800 rounded-tl-none'
                    }`}>
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      ) : (
                        <div className="markdown-body prose prose-sm max-w-none prose-slate">
                          <Markdown>{msg.text}</Markdown>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {isLoading && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="bg-slate-100 rounded-2xl rounded-tl-none px-5 py-4 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                    <span className="text-sm text-slate-500">Analisi in corso...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-200">
              <form onSubmit={handleSendMessage} className="relative flex items-center">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Fai una domanda sui documenti caricati..."
                  className="w-full pl-4 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all shadow-sm"
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 p-2 text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
