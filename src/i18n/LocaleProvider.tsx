import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction
} from "react";

export type LanguageCode = "fr" | "en";

interface LocaleContextValue {
  language: LanguageCode;
  setLanguage: Dispatch<SetStateAction<LanguageCode>>;
  t: (fr: string, en: string) => string;
}

const LANGUAGE_STORAGE_KEY = "portal-language";

const LocaleContext = createContext<LocaleContextValue | null>(null);

function readStoredLanguage(): LanguageCode {
  if (typeof window === "undefined") {
    return "fr";
  }
  const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return stored === "en" ? "en" : "fr";
}

export function LocaleProvider({
  children
}: {
  children: ReactNode;
}): JSX.Element {
  const [language, setLanguage] = useState<LanguageCode>(() => readStoredLanguage());

  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      language,
      setLanguage,
      t: (fr: string, en: string) => (language === "en" ? en : fr)
    }),
    [language]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider.");
  }
  return context;
}
