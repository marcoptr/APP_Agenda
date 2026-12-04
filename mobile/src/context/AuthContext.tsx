import React, { createContext, useCallback, useContext, useState } from 'react';

export interface Utente {
  id: number;
  username: string;
  email: string;
  nome: string;
  cognome: string;
  id_ruolo: number;
  ruolo_nome: string;
  ruolo_descrizione: string;
  attivo: boolean;
  stato: 'attivo' | 'disattivo' | 'in_attesa' | 'rifiutato';
}

interface AuthContextType {
  utente: Utente | null;
  token: string | null;
  gruppoAttivoId: number | null;
  login: (utente: Utente, token: string) => void;
  logout: () => void;
  impostaGruppoAttivo: (id: number | null) => void;
  aggiornaUtenteCorrente: (utenteAggiornato: Partial<Utente>) => void;
}

const AuthContext = createContext<AuthContextType>({
  utente: null,
  token: null,
  gruppoAttivoId: null,
  login: () => {},
  logout: () => {},
  impostaGruppoAttivo: () => {},
  aggiornaUtenteCorrente: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [utente, setUtente] = useState<Utente | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [gruppoAttivoId, setGruppoAttivoId] = useState<number | null>(null);

  const login = useCallback((nuovoUtente: Utente, nuovoToken: string) => {
    setUtente(nuovoUtente);
    setToken(nuovoToken);
    setGruppoAttivoId(null);
  }, []);

  const logout = useCallback(() => {
    setUtente(null);
    setToken(null);
    setGruppoAttivoId(null);
  }, []);

  const impostaGruppoAttivo = useCallback((id: number | null) => {
    setGruppoAttivoId(id);
  }, []);

  const aggiornaUtenteCorrente = useCallback((dati: Partial<Utente>) => {
    setUtente((prev) => (prev ? { ...prev, ...dati } : null));
  }, []);

  return (
    <AuthContext.Provider value={{
      utente,
      token,
      gruppoAttivoId,
      login,
      logout,
      impostaGruppoAttivo,
      aggiornaUtenteCorrente,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
