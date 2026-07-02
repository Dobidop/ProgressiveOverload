/**
 * App-wide user settings (currently the weight unit). Loaded once from the DB and
 * kept in memory so weight labels can render consistently without every screen
 * re-querying.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getUnits, setUnits as persistUnits } from '../db/queries';
import type { WeightUnit } from '../db/schema';

interface SettingsApi {
  units: WeightUnit;
  setUnits: (u: WeightUnit) => void;
  reload: () => void;
}

const Ctx = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [units, setUnitsState] = useState<WeightUnit>('kg');

  const reload = useCallback(() => {
    void getUnits().then(setUnitsState);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const setUnits = useCallback((u: WeightUnit) => {
    setUnitsState(u);
    void persistUnits(u);
  }, []);

  return <Ctx.Provider value={{ units, setUnits, reload }}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

export function useUnits(): WeightUnit {
  return useSettings().units;
}
